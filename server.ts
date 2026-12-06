import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import {
  ExamGenerationError,
  generateExamFromReference,
  parseDifficulty,
  parseQuestionSpecs,
} from './server/examGenerator.ts';
import { fetchQuranAyahs, fetchQuranSurahs } from './server/quranService.ts';
import { inspectUploadedTemplate } from './server/templateInspector.ts';
import type {
  ExamLanguage,
  NumeralSystem,
  PageSelectionMode,
  StudentGender,
} from './src/types/exam.ts';
import { isEnglishSubjectName } from './src/utils/examLogic.ts';

const PORT = 3000;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/quran/surahs', async (_req, res) => {
    try {
      const surahs = await fetchQuranSurahs();
      res.json({ surahs });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'تعذر تحميل قائمة السور القرآنية.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/quran/ayahs', async (req, res) => {
    try {
      const surah = Number.parseInt(String(req.query.surah ?? ''), 10);
      const from = Number.parseInt(String(req.query.from ?? '1'), 10);
      const toRaw = req.query.to !== undefined ? String(req.query.to) : '';
      const to = toRaw ? Number.parseInt(toRaw, 10) : from;

      if (!Number.isInteger(surah) || surah < 1 || surah > 114) {
        res.status(400).json({ error: 'رقم السورة غير صالح (١ - ١١٤).' });
        return;
      }
      if (!Number.isInteger(from) || from < 1) {
        res.status(400).json({ error: 'رقم الآية يجب أن يكون ١ فأكثر.' });
        return;
      }

      const data = await fetchQuranAyahs(
        surah,
        from,
        Number.isInteger(to) ? to : from
      );
      res.json(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'تعذر جلب الآية الكريمة.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/exams/generate', (req, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (
          uploadErr instanceof multer.MulterError &&
          uploadErr.code === 'LIMIT_FILE_SIZE'
        ) {
          res.status(400).json({
            error: 'حجم الملف المرجعي يتجاوز الحد الأقصى المسموح (١٥ ميجابايت).',
          });
          return;
        }
        res.status(400).json({
          error:
            uploadErr instanceof Error
              ? uploadErr.message
              : 'حدث خطأ أثناء رفع الملف المرجعي.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          error: 'يرجى رفع ملف مرجعي (PDF أو Word أو نص أو صورة) أولاً.',
        });
        return;
      }

      const requestAbortController = new AbortController();
      const handlePrematureClose = () => {
        if (!res.writableEnded) {
          requestAbortController.abort();
        }
      };
      res.on('close', handlePrematureClose);

      try {
        const specs = parseQuestionSpecs(req.body?.specs);
        const studentGender: StudentGender =
          req.body?.studentGender === 'male' ? 'male' : 'female';
        const subject =
          typeof req.body?.subject === 'string' ? req.body.subject : '';
        const examLanguage: ExamLanguage =
          req.body?.examLanguage === 'en'
            ? 'en'
            : req.body?.examLanguage === 'ar'
              ? 'ar'
              : isEnglishSubjectName(subject)
                ? 'en'
                : 'ar';
        const numeralSystem: NumeralSystem =
          examLanguage === 'en'
            ? 'western'
            : req.body?.numeralSystem === 'western'
              ? 'western'
              : 'arabic_indic';
        const difficulty = parseDifficulty(req.body?.difficulty);
        const grade = typeof req.body?.grade === 'string' ? req.body.grade : '';
        const instructions =
          typeof req.body?.instructions === 'string'
            ? req.body.instructions
            : '';

        const headerMetadata = {
          country:
            typeof req.body?.country === 'string'
              ? req.body.country
              : undefined,
          ministry:
            typeof req.body?.ministry === 'string'
              ? req.body.ministry
              : undefined,
          directorate:
            typeof req.body?.directorate === 'string'
              ? req.body.directorate
              : undefined,
          schoolName:
            typeof req.body?.schoolName === 'string'
              ? req.body.schoolName
              : undefined,
          examTitle:
            typeof req.body?.examTitle === 'string'
              ? req.body.examTitle
              : undefined,
          sectionLabel:
            typeof req.body?.sectionLabel === 'string'
              ? req.body.sectionLabel
              : undefined,
          academicYear:
            typeof req.body?.academicYear === 'string'
              ? req.body.academicYear
              : undefined,
          modelLabel:
            typeof req.body?.modelLabel === 'string'
              ? req.body.modelLabel
              : undefined,
          instructionText:
            typeof req.body?.instructionText === 'string'
              ? req.body.instructionText
              : undefined,
        };

        const rawPageMode = req.body?.pageMode;
        const pageMode: PageSelectionMode =
          rawPageMode === 'range' || rawPageMode === 'custom'
            ? rawPageMode
            : 'all';
        const pageFrom =
          typeof req.body?.pageFrom === 'string' ? req.body.pageFrom : '';
        const pageTo =
          typeof req.body?.pageTo === 'string' ? req.body.pageTo : '';
        const customPages =
          typeof req.body?.customPages === 'string' ? req.body.customPages : '';

        const decodedName = Buffer.from(
          req.file.originalname,
          'latin1'
        ).toString('utf8');
        const safeOriginalName = /[\u0600-\u06FF]/.test(decodedName)
          ? decodedName
          : req.file.originalname;

        const result = await generateExamFromReference({
          file: {
            originalname: safeOriginalName,
            mimetype: req.file.mimetype,
            buffer: req.file.buffer,
            size: req.file.size,
          },
          specs,
          studentGender,
          examLanguage,
          numeralSystem,
          difficulty,
          subject,
          grade,
          instructions,
          headerMetadata,
          pageSelection: {
            mode: pageMode,
            pageFrom,
            pageTo,
            customPages,
          },
          abortSignal: requestAbortController.signal,
        });

        if (!res.writableEnded) {
          res.json(result);
        }
      } catch (err) {
        if (res.writableEnded) {
          return;
        }
        if (err instanceof ExamGenerationError) {
          res.status(err.status).json({ error: err.message });
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'حدث خطأ غير متوقع أثناء توليد الاختبار.';
        res.status(500).json({ error: message });
      } finally {
        res.off('close', handlePrematureClose);
      }
    });
  });

  app.post('/api/templates/inspect', (req, res) => {
    upload.single('file')(req, res, async (uploadErr) => {
      if (uploadErr) {
        if (
          uploadErr instanceof multer.MulterError &&
          uploadErr.code === 'LIMIT_FILE_SIZE'
        ) {
          res.status(400).json({
            error: 'حجم ملف القالب يتجاوز الحد الأقصى المسموح (١٥ ميجابايت).',
          });
          return;
        }
        res.status(400).json({
          error:
            uploadErr instanceof Error
              ? uploadErr.message
              : 'حدث خطأ أثناء رفع ملف القالب.',
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          error: 'يرجى رفع ملف قالب (PDF أو Word أو صورة) أولاً.',
        });
        return;
      }

      const requestAbortController = new AbortController();
      const handlePrematureClose = () => {
        if (!res.writableEnded) {
          requestAbortController.abort();
        }
      };
      res.on('close', handlePrematureClose);

      try {
        const decodedName = Buffer.from(
          req.file.originalname,
          'latin1'
        ).toString('utf8');
        const safeOriginalName = /[\u0600-\u06FF]/.test(decodedName)
          ? decodedName
          : req.file.originalname;

        const result = await inspectUploadedTemplate({
          file: {
            originalname: safeOriginalName,
            mimetype: req.file.mimetype,
            buffer: req.file.buffer,
            size: req.file.size,
          },
          abortSignal: requestAbortController.signal,
        });

        if (!res.writableEnded) {
          res.json(result);
        }
      } catch (err) {
        if (res.writableEnded) {
          return;
        }
        if (err instanceof ExamGenerationError) {
          res.status(err.status).json({ error: err.message });
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'حدث خطأ غير متوقع أثناء فحص القالب.';
        res.status(500).json({ error: message });
      } finally {
        res.off('close', handlePrematureClose);
      }
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'نقطة الخدمة المطلوبة غير متوفرة حالياً على الخادم.',
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
