import {
  AlignmentType,
  BorderStyle,
  Document,
  Header,
  HorizontalPositionAlign,
  HorizontalPositionRelativeFrom,
  ImageRun,
  Packer,
  PageBorderDisplay,
  PageBorderOffsetFrom,
  PageBreak,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  TextWrappingType,
  VerticalAlign,
  VerticalPositionAlign,
  VerticalPositionRelativeFrom,
  WidthType,
} from 'docx';
import type {
  ExamDocument,
  ExamPrintColorMode,
  ExamQuestion,
  TemplateMcqChoicesLayout,
  TemplatePromptHeaderStyle,
  TemplateSubItemNumberStyle,
} from '../types/exam';
import { getExamFontOption, getHeaderFontOption } from './examFonts';
import {
  calculateTotalMarks,
  formatNumber,
  getExamLanguage,
} from './examLogic';
import { hasMathTokens, parseMathTokens } from './mathFormatting';
import { type DocxDensityMetrics, estimateExamVisualDensity } from './pageLayout';
import { applyColorModeToExam, prepareExamForExport } from './printColorMode';
import {
  formatChoiceLetterPrefix,
  formatQuestionNumberLabel,
  formatSubItemPrefix,
  hexToDocxColor,
} from './templateDesign';

type DocxBorderDef = {
  style: (typeof BorderStyle)[keyof typeof BorderStyle];
  size: number;
  color: string;
};

const BORDER_BLACK: DocxBorderDef = {
  style: BorderStyle.SINGLE,
  size: 8,
  color: '000000',
};

const BORDER_NONE: DocxBorderDef = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

function makeDocxBorder(
  style: (typeof BorderStyle)[keyof typeof BorderStyle],
  size: number,
  color: string
): DocxBorderDef {
  return { style, size, color };
}

interface QuestionDocxDesignOptions {
  borderHex?: string;
  primaryHex?: string;
  questionBgHex?: string;
  tableHeaderBgHex?: string;
  promptHeaderStyle?: TemplatePromptHeaderStyle;
  subItemsColumns?: 1 | 2;
  includePrompt?: boolean;
  subItemNumberStyle?: TemplateSubItemNumberStyle;
  mcqChoicesLayout?: TemplateMcqChoicesLayout;
}

function createDocxTextHelpers(baseFont: string) {
  function makeRun(
    text: string,
    isEnglish: boolean,
    options: {
      bold?: boolean;
      size?: number;
      color?: string;
      superScript?: boolean;
      subScript?: boolean;
      font?: string;
    } = {}
  ): TextRun {
    const isQuranText = /[﴿﴾۝\u0670\u0671\u0653\u06D6-\u06ED]/.test(text);
    return new TextRun({
      text,
      bold: options.bold ?? false,
      size: options.size ?? 24, // 12pt in half-points
      color: options.color ?? '000000',
      font: options.font ?? (isQuranText ? 'Traditional Arabic' : baseFont),
      rightToLeft: !isEnglish,
      superScript: options.superScript,
      subScript: options.subScript,
    });
  }

  function makeMathRuns(
    text: string,
    isEnglish: boolean,
    options: {
      bold?: boolean;
      size?: number;
      color?: string;
      numeralSystem?: ExamDocument['header']['numeralSystem'];
    } = {}
  ): TextRun[] {
  if (!text) return [];
  const numSys = isEnglish
    ? 'western'
    : (options.numeralSystem ?? 'arabic_indic');

  if (!hasMathTokens(text)) {
    return [makeRun(formatNumber(text, numSys), isEnglish, options)];
  }

  const tokens = parseMathTokens(text);
  const runs: TextRun[] = [];
  for (const token of tokens) {
    if (token.type === 'text') {
      if (token.value) {
        runs.push(
          makeRun(formatNumber(token.value, numSys), isEnglish, options)
        );
      }
    } else if (token.type === 'ruqaa') {
      runs.push(
        makeRun(formatNumber(token.value, numSys), false, {
          ...options,
          font: 'Aref Ruqaa',
        })
      );
    } else if (token.type === 'superscript') {
      runs.push(
        ...makeMathRuns(token.value, isEnglish, options).map(() =>
          makeRun(formatNumber(token.value, numSys), isEnglish, {
            ...options,
            superScript: true,
          })
        )
      );
    } else if (token.type === 'subscript') {
      runs.push(
        makeRun(formatNumber(token.value, numSys), isEnglish, {
          ...options,
          subScript: true,
        })
      );
    } else if (token.type === 'limit') {
      runs.push(
        makeRun(isEnglish ? 'lim' : 'نها', isEnglish, {
          ...options,
          bold: true,
        }),
        makeRun(`(${formatNumber(token.subscript, numSys)})`, isEnglish, {
          ...options,
          subScript: true,
        })
      );
    } else if (token.type === 'integral') {
      runs.push(makeRun('∫', isEnglish, options));
      if (token.lower) {
        runs.push(
          makeRun(formatNumber(token.lower, numSys), isEnglish, {
            ...options,
            subScript: true,
          })
        );
      }
      if (token.upper) {
        runs.push(
          makeRun(formatNumber(token.upper, numSys), isEnglish, {
            ...options,
            superScript: true,
          })
        );
      }
    } else if (token.type === 'root') {
      if (token.index?.trim()) {
        runs.push(
          makeRun(formatNumber(token.index.trim(), numSys), isEnglish, {
            ...options,
            superScript: true,
          })
        );
      }
      const inner = token.radicand.trim();
      const needsParens = inner.length > 1 && !/^[0-9٠-٩]+$/.test(inner);
      if (needsParens) {
        runs.push(makeRun('√(', isEnglish, options));
        runs.push(...makeMathRuns(inner, isEnglish, options));
        runs.push(makeRun(')', isEnglish, options));
      } else {
        runs.push(makeRun('√', isEnglish, options));
        runs.push(...makeMathRuns(inner, isEnglish, options));
      }
    } else {
      const numFormatted = formatNumber(token.numerator, numSys);
      const denFormatted = formatNumber(token.denominator, numSys);
      if (numFormatted.length <= 6 && denFormatted.length <= 6) {
        runs.push(
          makeRun(numFormatted, isEnglish, { ...options, superScript: true }),
          makeRun('⁄', isEnglish, options),
          makeRun(denFormatted, isEnglish, { ...options, subScript: true })
        );
      } else {
        runs.push(
          makeRun(`(${numFormatted}) / (${denFormatted})`, isEnglish, options)
        );
      }
    }
    }
    return runs;
  }

  return { makeRun, makeMathRuns };
}

function makeParagraph(
  runs: (TextRun | ImageRun)[],
  isEnglish: boolean,
  options: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spacingAfter?: number;
    spacingBefore?: number;
  } = {}
): Paragraph {
  return new Paragraph({
    bidirectional: !isEnglish,
    alignment: options.alignment ?? AlignmentType.START,
    spacing: {
      before: options.spacingBefore ?? 20,
      after: options.spacingAfter ?? 40,
    },
    children: runs,
  });
}

function wrapItemsWithColumns(
  itemBlocks: Paragraph[][],
  subItemsColumns: 1 | 2,
  isEnglish: boolean
): (Paragraph | Table)[] {
  if (subItemsColumns !== 2 || itemBlocks.length <= 1) {
    return itemBlocks.flat();
  }

  const rows: TableRow[] = [];
  for (let i = 0; i < itemBlocks.length; i += 2) {
    const first = itemBlocks[i];
    const second = itemBlocks[i + 1];
    rows.push(
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: BORDER_NONE,
              bottom: BORDER_NONE,
              left: BORDER_NONE,
              right: BORDER_NONE,
            },
            margins: { top: 10, bottom: 10, left: 60, right: 60 },
            children: first,
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: {
              top: BORDER_NONE,
              bottom: BORDER_NONE,
              left: BORDER_NONE,
              right: BORDER_NONE,
            },
            margins: { top: 10, bottom: 10, left: 60, right: 60 },
            children:
              second && second.length > 0
                ? second
                : [makeParagraph([], isEnglish, { spacingBefore: 0, spacingAfter: 0 })],
          }),
        ],
      })
    );
  }

  return [
    new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: BORDER_NONE,
        bottom: BORDER_NONE,
        left: BORDER_NONE,
        right: BORDER_NONE,
        insideHorizontal: BORDER_NONE,
        insideVertical: BORDER_NONE,
      },
      rows,
    }),
  ];
}

function buildQuestionContentParagraphs(
  q: ExamQuestion,
  numeralSystem: ExamDocument['header']['numeralSystem'],
  metrics: DocxDensityMetrics,
  isEnglish: boolean,
  baseFont: string,
  designOpts?: QuestionDocxDesignOptions
): (Paragraph | Table)[] {
  const { makeRun, makeMathRuns } = createDocxTextHelpers(baseFont);
  const blocks: (Paragraph | Table)[] = [];
  const itemGap = metrics.paragraphSpacingAfter;
  const beforeTiny = Math.max(10, Math.round(itemGap * 0.35));

  const borderHex = designOpts?.borderHex ?? '000000';
  const primaryHex = designOpts?.primaryHex ?? '000000';
  const questionBgHex = designOpts?.questionBgHex ?? 'F8FAFC';
  const tableHeaderBgHex = designOpts?.tableHeaderBgHex ?? 'F1F5F9';
  const promptHeaderStyle = designOpts?.promptHeaderStyle ?? 'underline';
  const subItemsColumns = designOpts?.subItemsColumns ?? 1;
  const includePrompt = designOpts?.includePrompt ?? true;
  const subItemNumberStyle = designOpts?.subItemNumberStyle ?? 'paren';
  const mcqChoicesLayout = designOpts?.mcqChoicesLayout ?? 'inline_parens';
  const innerBorder = makeDocxBorder(BorderStyle.SINGLE, 8, borderHex);
  const fmtSubPrefix = (idx: number) =>
    formatSubItemPrefix(idx, subItemNumberStyle, isEnglish, (v) =>
      formatNumber(v, numeralSystem)
    );

  if (includePrompt) {
    const promptRuns = makeMathRuns(q.promptTitle, isEnglish, {
      bold: true,
      size: metrics.titleHalfPt,
      color: primaryHex,
      numeralSystem,
    });
    if (promptHeaderStyle === 'shaded_bar') {
      blocks.push(
        new Paragraph({
          bidirectional: !isEnglish,
          alignment: AlignmentType.START,
          shading: { fill: questionBgHex },
          spacing: {
            before: beforeTiny,
            after: metrics.promptSpacingAfter,
          },
          children: promptRuns,
        })
      );
    } else if (promptHeaderStyle === 'underline') {
      blocks.push(
        new Paragraph({
          bidirectional: !isEnglish,
          alignment: AlignmentType.START,
          border: {
            bottom: makeDocxBorder(BorderStyle.SINGLE, 6, primaryHex),
          },
          spacing: {
            before: beforeTiny,
            after: metrics.promptSpacingAfter,
          },
          children: promptRuns,
        })
      );
    } else {
      blocks.push(
        makeParagraph(promptRuns, isEnglish, {
          spacingBefore: beforeTiny,
          spacingAfter: metrics.promptSpacingAfter,
        })
      );
    }
  }

  if (q.type === 'fill_blank') {
    const itemGroups = q.items.map((item, i) => {
      return [
        makeParagraph(
          [
            makeRun(`${fmtSubPrefix(i)} `, isEnglish, {
              bold: true,
              size: metrics.bodyHalfPt,
            }),
            ...makeMathRuns(item.text, isEnglish, {
              size: metrics.bodyHalfPt,
              numeralSystem,
            }),
          ],
          isEnglish,
          {
            spacingBefore: beforeTiny,
            spacingAfter: itemGap,
          }
        ),
      ];
    });
    blocks.push(...wrapItemsWithColumns(itemGroups, subItemsColumns, isEnglish));
  } else if (q.type === 'mcq') {
    const choiceJoiner = isEnglish ? '  /  ' : '  ،  ';
    if (mcqChoicesLayout === 'grid_2col' || mcqChoicesLayout === 'stacked') {
      q.items.forEach((item, i) => {
        blocks.push(
          makeParagraph(
            [
              makeRun(`${fmtSubPrefix(i)} `, isEnglish, {
                bold: true,
                size: metrics.bodyHalfPt,
              }),
              ...makeMathRuns(item.text, isEnglish, {
                size: metrics.bodyHalfPt,
                numeralSystem,
              }),
            ],
            isEnglish,
            { spacingBefore: beforeTiny, spacingAfter: Math.max(10, Math.round(itemGap * 0.4)) }
          )
        );
        const choices = item.choices ?? [];
        if (mcqChoicesLayout === 'grid_2col' && choices.length > 1) {
          const gridRows: TableRow[] = [];
          for (let c = 0; c < choices.length; c += 2) {
            const firstChoice = choices[c];
            const secondChoice = choices[c + 1];
            gridRows.push(
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: {
                      top: BORDER_NONE,
                      bottom: BORDER_NONE,
                      left: BORDER_NONE,
                      right: BORDER_NONE,
                    },
                    margins: { top: 8, bottom: 8, left: 80, right: 80 },
                    children: [
                      makeParagraph(
                        [
                          makeRun(
                            `${formatChoiceLetterPrefix(c, isEnglish)} `,
                            isEnglish,
                            { bold: true, size: metrics.bodyHalfPt }
                          ),
                          ...makeMathRuns(firstChoice, isEnglish, {
                            size: metrics.bodyHalfPt,
                            numeralSystem,
                          }),
                        ],
                        isEnglish,
                        { spacingBefore: 0, spacingAfter: 0 }
                      ),
                    ],
                  }),
                  new TableCell({
                    width: { size: 50, type: WidthType.PERCENTAGE },
                    borders: {
                      top: BORDER_NONE,
                      bottom: BORDER_NONE,
                      left: BORDER_NONE,
                      right: BORDER_NONE,
                    },
                    margins: { top: 8, bottom: 8, left: 80, right: 80 },
                    children:
                      secondChoice !== undefined
                        ? [
                            makeParagraph(
                              [
                                makeRun(
                                  `${formatChoiceLetterPrefix(c + 1, isEnglish)} `,
                                  isEnglish,
                                  { bold: true, size: metrics.bodyHalfPt }
                                ),
                                ...makeMathRuns(secondChoice, isEnglish, {
                                  size: metrics.bodyHalfPt,
                                  numeralSystem,
                                }),
                              ],
                              isEnglish,
                              { spacingBefore: 0, spacingAfter: 0 }
                            ),
                          ]
                        : [makeParagraph([], isEnglish, { spacingBefore: 0, spacingAfter: 0 })],
                  }),
                ],
              })
            );
          }
          blocks.push(
            new Table({
              visuallyRightToLeft: !isEnglish,
              width: { size: 100, type: WidthType.PERCENTAGE },
              layout: TableLayoutType.FIXED,
              borders: {
                top: BORDER_NONE,
                bottom: BORDER_NONE,
                left: BORDER_NONE,
                right: BORDER_NONE,
                insideHorizontal: BORDER_NONE,
                insideVertical: BORDER_NONE,
              },
              rows: gridRows,
            })
          );
        } else {
          choices.forEach((choice, cIdx) => {
            blocks.push(
              makeParagraph(
                [
                  makeRun(
                    `   ${formatChoiceLetterPrefix(cIdx, isEnglish)} `,
                    isEnglish,
                    { bold: true, size: metrics.bodyHalfPt }
                  ),
                  ...makeMathRuns(choice, isEnglish, {
                    size: metrics.bodyHalfPt,
                    numeralSystem,
                  }),
                ],
                isEnglish,
                {
                  spacingBefore: 0,
                  spacingAfter:
                    cIdx === choices.length - 1 ? itemGap : beforeTiny,
                }
              )
            );
          });
        }
      });
    } else if (mcqChoicesLayout === 'lettered_inline') {
      const itemGroups = q.items.map((item, i) => {
        const choiceRuns: TextRun[] = [];
        (item.choices ?? []).forEach((choice, cIdx) => {
          if (cIdx > 0) {
            choiceRuns.push(
              makeRun('    ', isEnglish, { size: metrics.bodyHalfPt })
            );
          }
          choiceRuns.push(
            makeRun(`${formatChoiceLetterPrefix(cIdx, isEnglish)} `, isEnglish, {
              bold: true,
              size: metrics.bodyHalfPt,
            }),
            ...makeMathRuns(choice, isEnglish, {
              size: metrics.bodyHalfPt,
              numeralSystem,
            })
          );
        });

        return [
          makeParagraph(
            [
              makeRun(`${fmtSubPrefix(i)} `, isEnglish, {
                bold: true,
                size: metrics.bodyHalfPt,
              }),
              ...makeMathRuns(item.text, isEnglish, {
                size: metrics.bodyHalfPt,
                numeralSystem,
              }),
              makeRun('   ', isEnglish, { size: metrics.bodyHalfPt }),
              ...choiceRuns,
            ],
            isEnglish,
            { spacingBefore: beforeTiny, spacingAfter: itemGap }
          ),
        ];
      });
      blocks.push(...wrapItemsWithColumns(itemGroups, subItemsColumns, isEnglish));
    } else {
      const itemGroups = q.items.map((item, i) => {
        const choiceRuns: TextRun[] = [
          makeRun('( ', isEnglish, { bold: true, size: metrics.bodyHalfPt }),
        ];
        (item.choices ?? []).forEach((choice, cIdx) => {
          if (cIdx > 0) {
            choiceRuns.push(
              makeRun(choiceJoiner, isEnglish, {
                bold: true,
                size: metrics.bodyHalfPt,
              })
            );
          }
          choiceRuns.push(
            ...makeMathRuns(choice, isEnglish, {
              bold: true,
              size: metrics.bodyHalfPt,
              numeralSystem,
            })
          );
        });
        choiceRuns.push(
          makeRun(' )', isEnglish, { bold: true, size: metrics.bodyHalfPt })
        );

        return [
          makeParagraph(
            [
              makeRun(`${fmtSubPrefix(i)} `, isEnglish, {
                bold: true,
                size: metrics.bodyHalfPt,
              }),
              ...makeMathRuns(item.text, isEnglish, {
                size: metrics.bodyHalfPt,
                numeralSystem,
              }),
              makeRun('   ', isEnglish, { size: metrics.bodyHalfPt }),
              ...choiceRuns,
            ],
            isEnglish,
            { spacingBefore: beforeTiny, spacingAfter: itemGap }
          ),
        ];
      });
      blocks.push(...wrapItemsWithColumns(itemGroups, subItemsColumns, isEnglish));
    }
  } else if (q.type === 'true_false') {
    const itemGroups = q.items.map((item, i) => {
      return [
        makeParagraph(
          [
            makeRun(`${fmtSubPrefix(i)} (      )  `, isEnglish, {
              bold: true,
              size: metrics.bodyHalfPt,
            }),
            ...makeMathRuns(item.text, isEnglish, {
              size: metrics.bodyHalfPt,
              numeralSystem,
            }),
          ],
          isEnglish,
          { spacingBefore: beforeTiny, spacingAfter: itemGap }
        ),
      ];
    });
    blocks.push(...wrapItemsWithColumns(itemGroups, subItemsColumns, isEnglish));
  } else if (q.type === 'matching') {
    const pairs = q.matchingPairs ?? [];
    const matchSize = Math.max(15, metrics.bodyHalfPt - 1);
    const colATitle = q.columnATitle || (isEnglish ? '( A )' : '( أ )');
    const colBTitle = q.columnBTitle || (isEnglish ? '( B )' : '( ب )');
    const matchingTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              shading: { fill: tableHeaderBgHex },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: [
                makeParagraph(
                  makeMathRuns(colATitle, isEnglish, {
                    bold: true,
                    size: matchSize,
                    numeralSystem,
                  }),
                  isEnglish,
                  {
                    alignment: AlignmentType.CENTER,
                    spacingBefore: beforeTiny,
                    spacingAfter: beforeTiny,
                  }
                ),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              shading: { fill: tableHeaderBgHex },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: [
                makeParagraph(
                  makeMathRuns(colBTitle, isEnglish, {
                    bold: true,
                    size: matchSize,
                    numeralSystem,
                  }),
                  isEnglish,
                  {
                    alignment: AlignmentType.CENTER,
                    spacingBefore: beforeTiny,
                    spacingAfter: beforeTiny,
                  }
                ),
              ],
            }),
          ],
        }),
        ...pairs.map(
          (pair, idx) =>
            new TableRow({
              children: [
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: {
                    top: innerBorder,
                    bottom: innerBorder,
                    left: innerBorder,
                    right: innerBorder,
                  },
                  children: [
                    makeParagraph(
                      [
                        makeRun(
                          `${formatNumber(idx + 1, numeralSystem)}- `,
                          isEnglish,
                          { size: matchSize }
                        ),
                        ...makeMathRuns(pair.columnA, isEnglish, {
                          size: matchSize,
                          numeralSystem,
                        }),
                      ],
                      isEnglish,
                      { spacingBefore: beforeTiny, spacingAfter: beforeTiny }
                    ),
                  ],
                }),
                new TableCell({
                  width: { size: 50, type: WidthType.PERCENTAGE },
                  borders: {
                    top: innerBorder,
                    bottom: innerBorder,
                    left: innerBorder,
                    right: innerBorder,
                  },
                  children: [
                    makeParagraph(
                      [
                        makeRun('- ', isEnglish, { size: matchSize }),
                        ...makeMathRuns(pair.columnB, isEnglish, {
                          size: matchSize,
                          numeralSystem,
                        }),
                      ],
                      isEnglish,
                      {
                        spacingBefore: beforeTiny,
                        spacingAfter: beforeTiny,
                      }
                    ),
                  ],
                }),
              ],
            })
        ),
      ],
    });
    blocks.push(matchingTable);
    blocks.push(
      makeParagraph([makeRun('', isEnglish)], isEnglish, {
        spacingBefore: 0,
        spacingAfter: beforeTiny,
      })
    );
  } else if (q.type === 'text_image_matching') {
    const pairs = q.matchingPairs ?? [];
    const matchSize = Math.max(15, metrics.bodyHalfPt - 1);
    const colATitle =
      q.columnATitle || (isEnglish ? '( Text )' : '( العبارات / النصوص )');
    const colBTitle = q.columnBTitle || (isEnglish ? '( Images )' : '( الصور )');
    const textImgTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              shading: { fill: tableHeaderBgHex },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: [
                makeParagraph(
                  makeMathRuns(colATitle, isEnglish, {
                    bold: true,
                    size: matchSize,
                    numeralSystem,
                  }),
                  isEnglish,
                  {
                    alignment: AlignmentType.CENTER,
                    spacingBefore: beforeTiny,
                    spacingAfter: beforeTiny,
                  }
                ),
              ],
            }),
            new TableCell({
              width: { size: 50, type: WidthType.PERCENTAGE },
              shading: { fill: tableHeaderBgHex },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: [
                makeParagraph(
                  makeMathRuns(colBTitle, isEnglish, {
                    bold: true,
                    size: matchSize,
                    numeralSystem,
                  }),
                  isEnglish,
                  {
                    alignment: AlignmentType.CENTER,
                    spacingBefore: beforeTiny,
                    spacingAfter: beforeTiny,
                  }
                ),
              ],
            }),
          ],
        }),
        ...pairs.map((pair, idx) => {
          const imgMatch = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(
            pair.columnB ?? ''
          );
          let imgCellParagraph: Paragraph;
          if (imgMatch) {
            const binaryStr = atob(imgMatch[2]);
            const bytes = new Uint8Array(binaryStr.length);
            for (let b = 0; b < binaryStr.length; b += 1) {
              bytes[b] = binaryStr.charCodeAt(b);
            }
            const imgType = imgMatch[1].toLowerCase() === 'png' ? 'png' : 'jpg';
            imgCellParagraph = makeParagraph(
              [
                new ImageRun({
                  type: imgType,
                  data: bytes,
                  transformation: { width: 72, height: 54 },
                }),
              ],
              isEnglish,
              {
                alignment: AlignmentType.CENTER,
                spacingBefore: beforeTiny,
                spacingAfter: beforeTiny,
              }
            );
          } else {
            imgCellParagraph = makeParagraph(
              [makeRun('—', isEnglish, { size: matchSize })],
              isEnglish,
              {
                alignment: AlignmentType.CENTER,
                spacingBefore: beforeTiny,
                spacingAfter: beforeTiny,
              }
            );
          }

          return new TableRow({
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                borders: {
                  top: innerBorder,
                  bottom: innerBorder,
                  left: innerBorder,
                  right: innerBorder,
                },
                children: [
                  makeParagraph(
                    [
                      makeRun(
                        `${formatNumber(idx + 1, numeralSystem)}- `,
                        isEnglish,
                        { size: matchSize }
                      ),
                      ...makeMathRuns(pair.columnA, isEnglish, {
                        size: matchSize,
                        numeralSystem,
                      }),
                    ],
                    isEnglish,
                    { spacingBefore: beforeTiny, spacingAfter: beforeTiny }
                  ),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                verticalAlign: VerticalAlign.CENTER,
                borders: {
                  top: innerBorder,
                  bottom: innerBorder,
                  left: innerBorder,
                  right: innerBorder,
                },
                children: [imgCellParagraph],
              }),
            ],
          });
        }),
      ],
    });
    blocks.push(textImgTable);
    blocks.push(
      makeParagraph([makeRun('', isEnglish)], isEnglish, {
        spacingBefore: 0,
        spacingAfter: beforeTiny,
      })
    );
  } else if (q.type === 'comparison_table') {
    const cols =
      q.comparisonColumns && q.comparisonColumns.length > 0
        ? q.comparisonColumns
        : isEnglish
          ? ['First Option', 'Second Option']
          : ['الخيار الأول', 'الخيار الثاني'];
    const rows = q.comparisonRows ?? [];
    const compSize = Math.max(15, metrics.bodyHalfPt - 1);
    const totalCols = cols.length + 1;
    const criterionPct = Math.max(22, Math.round(100 / totalCols));
    const valuePct = Math.floor((100 - criterionPct) / cols.length);

    const compTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: criterionPct, type: WidthType.PERCENTAGE },
              shading: { fill: tableHeaderBgHex },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: [
                makeParagraph(
                  makeMathRuns(
                    q.columnATitle || (isEnglish ? 'Criterion' : 'وجه المقارنة'),
                    isEnglish,
                    { bold: true, size: compSize, numeralSystem }
                  ),
                  isEnglish,
                  {
                    alignment: AlignmentType.CENTER,
                    spacingBefore: beforeTiny,
                    spacingAfter: beforeTiny,
                  }
                ),
              ],
            }),
            ...cols.map(
              (colTitle) =>
                new TableCell({
                  width: { size: valuePct, type: WidthType.PERCENTAGE },
                  shading: { fill: tableHeaderBgHex },
                  borders: {
                    top: innerBorder,
                    bottom: innerBorder,
                    left: innerBorder,
                    right: innerBorder,
                  },
                  children: [
                    makeParagraph(
                      makeMathRuns(colTitle, isEnglish, {
                        bold: true,
                        size: compSize,
                        numeralSystem,
                      }),
                      isEnglish,
                      {
                        alignment: AlignmentType.CENTER,
                        spacingBefore: beforeTiny,
                        spacingAfter: beforeTiny,
                      }
                    ),
                  ],
                })
            ),
          ],
        }),
        ...rows.map(
          (row, rIdx) =>
            new TableRow({
              children: [
                new TableCell({
                  width: { size: criterionPct, type: WidthType.PERCENTAGE },
                  borders: {
                    top: innerBorder,
                    bottom: innerBorder,
                    left: innerBorder,
                    right: innerBorder,
                  },
                  children: [
                    makeParagraph(
                      [
                        makeRun(
                          `${formatNumber(rIdx + 1, numeralSystem)}- `,
                          isEnglish,
                          { bold: true, size: compSize }
                        ),
                        ...makeMathRuns(row.criterion, isEnglish, {
                          bold: true,
                          size: compSize,
                          numeralSystem,
                        }),
                      ],
                      isEnglish,
                      { spacingBefore: beforeTiny, spacingAfter: beforeTiny }
                    ),
                  ],
                }),
                ...cols.map(
                  (_, colIdx) =>
                    new TableCell({
                      width: { size: valuePct, type: WidthType.PERCENTAGE },
                      borders: {
                        top: innerBorder,
                        bottom: innerBorder,
                        left: innerBorder,
                        right: innerBorder,
                      },
                      children: [
                        makeParagraph(
                          makeMathRuns(row.values[colIdx] ?? '', isEnglish, {
                            size: compSize,
                            numeralSystem,
                          }),
                          isEnglish,
                          { spacingBefore: beforeTiny, spacingAfter: beforeTiny }
                        ),
                      ],
                    })
                ),
              ],
            })
        ),
      ],
    });
    blocks.push(compTable);
    blocks.push(
      makeParagraph([makeRun('', isEnglish)], isEnglish, {
        spacingBefore: 0,
        spacingAfter: beforeTiny,
      })
    );
  } else if (q.type === 'image_question') {
    const imgs = (q.images ?? []).slice(0, 1);
    const unifiedSize = Math.max(
      20,
      Math.min(100, q.imageSizePercent ?? imgs[0]?.sizePercent ?? 50)
    );
    const alignment = q.imageAlignment ?? 'center';
    const placement = q.subQuestionPlacement ?? 'below';
    const subItems = q.items.filter((item) => item.text.trim().length > 0);
    const isBeside =
      placement === 'beside' && subItems.length > 0 && imgs.length > 0;
    const maxCellWidthPx = 460;

    const docxAlign =
      alignment === 'right'
        ? AlignmentType.RIGHT
        : alignment === 'left'
          ? AlignmentType.LEFT
          : AlignmentType.CENTER;

    const makeImageBlocksForWidth = (
      availPx: number,
      targetPct: number,
      paraAlign: (typeof AlignmentType)[keyof typeof AlignmentType]
    ): Paragraph[] => {
      const out: Paragraph[] = [];
      imgs.forEach((img, i) => {
        const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(
          img.dataUrl
        );
        if (match) {
          const binaryStr = atob(match[2]);
          const bytes = new Uint8Array(binaryStr.length);
          for (let b = 0; b < binaryStr.length; b += 1) {
            bytes[b] = binaryStr.charCodeAt(b);
          }
          const ratio = Math.max(0.3, Math.min(4, img.aspectRatio || 1.35));
          const targetW = Math.max(
            48,
            Math.round((availPx * targetPct) / 100)
          );
          const targetH = Math.max(24, Math.round(targetW / ratio));
          const imgType = match[1].toLowerCase() === 'png' ? 'png' : 'jpg';

          out.push(
            makeParagraph(
              [
                new ImageRun({
                  type: imgType,
                  data: bytes,
                  transformation: {
                    width: targetW,
                    height: targetH,
                  },
                }),
              ],
              isEnglish,
              {
                alignment: paraAlign,
                spacingBefore: beforeTiny,
                spacingAfter: img.caption?.trim() ? 20 : itemGap,
              }
            )
          );
        }

        if (img.caption?.trim()) {
          out.push(
            makeParagraph(
              makeMathRuns(img.caption.trim(), isEnglish, {
                size: metrics.bodyHalfPt,
                numeralSystem,
              }),
              isEnglish,
              {
                alignment: paraAlign,
                spacingBefore: 0,
                spacingAfter: itemGap,
              }
            )
          );
        }
      });
      return out;
    };

    const makeSubItemParagraphs = (): Paragraph[] => {
      if (subItems.length === 0) return [];
      if (subItems.length === 1) {
        return [
          makeParagraph(
            makeMathRuns(subItems[0].text, isEnglish, {
              size: metrics.bodyHalfPt,
              numeralSystem,
            }),
            isEnglish,
            {
              spacingBefore: beforeTiny,
              spacingAfter: itemGap,
            }
          ),
        ];
      }
      return subItems.map((item, i) => {
        return makeParagraph(
          [
            makeRun(`${fmtSubPrefix(i)} `, isEnglish, {
              bold: true,
              size: metrics.bodyHalfPt,
            }),
            ...makeMathRuns(item.text, isEnglish, {
              size: metrics.bodyHalfPt,
              numeralSystem,
            }),
          ],
          isEnglish,
          {
            spacingBefore: beforeTiny,
            spacingAfter: itemGap,
          }
        );
      });
    };

    if (isBeside) {
      const imgColPct = Math.min(72, Math.max(20, unifiedSize));
      const textColPct = 100 - imgColPct;
      const imgColPx = Math.round((maxCellWidthPx * imgColPct) / 100);
      const imageParagraphs = makeImageBlocksForWidth(
        imgColPx,
        100,
        AlignmentType.CENTER
      );
      const textParagraphs = makeSubItemParagraphs();

      const imgCell = new TableCell({
        width: { size: imgColPct, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.TOP,
        borders: {
          top: BORDER_NONE,
          bottom: BORDER_NONE,
          left: BORDER_NONE,
          right: BORDER_NONE,
        },
        margins: { top: 20, bottom: 20, left: 60, right: 60 },
        children: imageParagraphs.length > 0 ? imageParagraphs : [makeParagraph([], isEnglish)],
      });

      const textCell = new TableCell({
        width: { size: textColPct, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.TOP,
        borders: {
          top: BORDER_NONE,
          bottom: BORDER_NONE,
          left: BORDER_NONE,
          right: BORDER_NONE,
        },
        margins: { top: 20, bottom: 20, left: 60, right: 60 },
        children: textParagraphs.length > 0 ? textParagraphs : [makeParagraph([], isEnglish)],
      });

      const imagesFirstInRow = isEnglish
        ? alignment === 'left'
        : alignment === 'right';

      blocks.push(
        new Table({
          visuallyRightToLeft: !isEnglish,
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          borders: {
            top: BORDER_NONE,
            bottom: BORDER_NONE,
            left: BORDER_NONE,
            right: BORDER_NONE,
            insideHorizontal: BORDER_NONE,
            insideVertical: BORDER_NONE,
          },
          rows: [
            new TableRow({
              children: imagesFirstInRow
                ? [imgCell, textCell]
                : [textCell, imgCell],
            }),
          ],
        })
      );
      blocks.push(
        makeParagraph([makeRun('', isEnglish)], isEnglish, {
          spacingBefore: 0,
          spacingAfter: beforeTiny,
        })
      );
    } else {
      blocks.push(...makeImageBlocksForWidth(maxCellWidthPx, unifiedSize, docxAlign));
      blocks.push(...makeSubItemParagraphs());
    }
  } else {
    // Essay / short answer
    const itemGroups = q.items.map((item, i) => {
      const group: Paragraph[] = [
        makeParagraph(
          [
            makeRun(`${fmtSubPrefix(i)} `, isEnglish, {
              bold: true,
              size: metrics.bodyHalfPt,
            }),
            ...makeMathRuns(item.text, isEnglish, {
              size: metrics.bodyHalfPt,
              numeralSystem,
            }),
          ],
          isEnglish,
          {
            spacingBefore: beforeTiny,
            spacingAfter: Math.max(15, Math.round(itemGap * 0.7)),
          }
        ),
      ];
      const lineCount = item.answerLines ?? 0;
      for (let l = 0; l < lineCount; l += 1) {
        group.push(
          makeParagraph(
            [
              makeRun(
                '................................................................................................................',
                isEnglish,
                { size: metrics.smallHalfPt, color: '555555' }
              ),
            ],
            isEnglish,
            { spacingBefore: 0, spacingAfter: metrics.answerLineSpacingAfter }
          )
        );
      }
      return group;
    });
    blocks.push(...wrapItemsWithColumns(itemGroups, subItemsColumns, isEnglish));
  }

  return blocks;
}

function buildAnswerKeySection(
  exam: ExamDocument,
  isEnglish: boolean,
  sys: ExamDocument['header']['numeralSystem'],
  baseFont: string
): (Paragraph | Table)[] {
  const { makeRun, makeMathRuns } = createDocxTextHelpers(baseFont);
  const blocks: (Paragraph | Table)[] = [
    new Paragraph({
      children: [new PageBreak()],
    }),
    makeParagraph(
      [
        makeRun(
          isEnglish
            ? `Answer Key — ${formatNumber(exam.header.examTitle, sys)} (${formatNumber(exam.header.subject, sys)})`
            : `نموذج الإجابة — ${formatNumber(exam.header.examTitle, sys)} (${formatNumber(exam.header.subject, sys)})`,
          isEnglish,
          { bold: true, size: 28 }
        ),
      ],
      isEnglish,
      { alignment: AlignmentType.CENTER, spacingAfter: 160 }
    ),
  ];

  exam.questions.forEach((q, qIdx) => {
    const qNum = formatNumber(qIdx + 1, sys);
    blocks.push(
      makeParagraph(
        [
          makeRun(`${isEnglish ? 'Q' : 'س'}${qNum}: `, isEnglish, {
            bold: true,
            size: 24,
          }),
          ...makeMathRuns(q.promptTitle, isEnglish, {
            bold: true,
            size: 24,
            numeralSystem: sys,
          }),
          makeRun(
            isEnglish
              ? ` (${formatNumber(q.marks, sys)} pts)`
              : ` (${formatNumber(q.marks, sys)} درجات)`,
            isEnglish,
            {
              size: 22,
              color: '334155',
            }
          ),
        ],
        isEnglish,
        { spacingBefore: 120, spacingAfter: 60 }
      )
    );

    if (q.type === 'matching') {
      (q.matchingPairs ?? []).forEach((pair, pIdx) => {
        blocks.push(
          makeParagraph(
            [
              makeRun(`${formatNumber(pIdx + 1, sys)}) `, isEnglish, {
                size: 22,
              }),
              ...makeMathRuns(pair.columnA, isEnglish, {
                size: 22,
                numeralSystem: sys,
              }),
              makeRun(`  ${isEnglish ? '→' : '←'}  `, isEnglish, { size: 22 }),
              ...makeMathRuns(pair.columnB, isEnglish, {
                size: 22,
                numeralSystem: sys,
              }),
            ],
            isEnglish
          )
        );
      });
    } else if (q.type === 'text_image_matching') {
      (q.matchingPairs ?? []).forEach((pair, pIdx) => {
        const runs: (TextRun | ImageRun)[] = [
          makeRun(`${formatNumber(pIdx + 1, sys)}) `, isEnglish, {
            size: 22,
          }),
          ...makeMathRuns(pair.columnA, isEnglish, {
            size: 22,
            numeralSystem: sys,
          }),
          makeRun(`  ${isEnglish ? '→' : '←'}  `, isEnglish, { size: 22 }),
        ];
        const imgMatch = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(
          pair.columnB ?? ''
        );
        if (imgMatch) {
          const binaryStr = atob(imgMatch[2]);
          const bytes = new Uint8Array(binaryStr.length);
          for (let b = 0; b < binaryStr.length; b += 1) {
            bytes[b] = binaryStr.charCodeAt(b);
          }
          runs.push(
            new ImageRun({
              type: imgMatch[1].toLowerCase() === 'png' ? 'png' : 'jpg',
              data: bytes,
              transformation: { width: 42, height: 32 },
            })
          );
        } else {
          runs.push(
            makeRun(isEnglish ? 'No image' : 'بدون صورة', isEnglish, {
              size: 22,
            })
          );
        }
        blocks.push(makeParagraph(runs, isEnglish));
      });
    } else if (q.type === 'comparison_table') {
      const cols = q.comparisonColumns ?? ['الخيار الأول', 'الخيار الثاني'];
      blocks.push(
        makeParagraph(
          [
            makeRun(
              isEnglish
                ? `Columns: [ ${cols.join(' | ')} ]`
                : `الأعمدة: [ ${cols.join(' | ')} ]`,
              isEnglish,
              { bold: true, size: 22 }
            ),
          ],
          isEnglish,
          { spacingBefore: 40, spacingAfter: 60 }
        )
      );
      (q.comparisonRows ?? []).forEach((row, rIdx) => {
        const valText = row.values.join('  |  ');
        blocks.push(
          makeParagraph(
            [
              makeRun(`${formatNumber(rIdx + 1, sys)}) `, isEnglish, {
                size: 22,
              }),
              ...makeMathRuns(row.criterion, isEnglish, {
                size: 22,
                numeralSystem: sys,
              }),
              makeRun(' : ', isEnglish, { size: 22 }),
              ...makeMathRuns(valText, isEnglish, {
                size: 22,
                numeralSystem: sys,
              }),
            ],
            isEnglish
          )
        );
      });
    } else if (q.type === 'image_question') {
      (q.images ?? []).slice(0, 1).forEach((img) => {
        if (img.answerText?.trim() || img.caption?.trim()) {
          const ans =
            img.answerText?.trim() ||
            (isEnglish
              ? 'Open answer (teacher discretion)'
              : 'إجابة مفتوحة حسب تقدير المعلم');
          blocks.push(
            makeParagraph(
              [
                makeRun(`${isEnglish ? 'Image:' : 'الصورة:'} `, isEnglish, {
                  size: 22,
                }),
                ...makeMathRuns(ans, isEnglish, {
                  size: 22,
                  numeralSystem: sys,
                }),
              ],
              isEnglish
            )
          );
        }
      });
      q.items
        .filter(
          (item) =>
            item.text.trim().length > 0 || Boolean(item.answerText?.trim())
        )
        .forEach((item, iIdx, arr) => {
          const iNum = formatNumber(iIdx + 1, sys);
          const answerDisplay =
            item.answerText?.trim() ||
            (isEnglish
              ? 'Open answer (teacher discretion)'
              : 'إجابة مفتوحة حسب تقدير المعلم');
          blocks.push(
            makeParagraph(
              arr.length > 1
                ? [
                    makeRun(`${iNum}) `, isEnglish, { size: 22 }),
                    ...makeMathRuns(answerDisplay, isEnglish, {
                      size: 22,
                      numeralSystem: sys,
                    }),
                  ]
                : makeMathRuns(answerDisplay, isEnglish, {
                    size: 22,
                    numeralSystem: sys,
                  }),
              isEnglish
            )
          );
        });
    } else {
      q.items.forEach((item, iIdx) => {
        const iNum = formatNumber(iIdx + 1, sys);
        let answerDisplay = '';
        if (q.type === 'true_false') {
          answerDisplay = item.isTrue
            ? isEnglish
              ? '✓ (True)'
              : '✓ (صح)'
            : isEnglish
              ? '× (False)'
              : '× (خطأ)';
        } else if (q.type === 'mcq') {
          const idx = item.correctChoiceIndex ?? 0;
          answerDisplay =
            item.choices?.[idx] ?? (isEnglish ? 'Not selected' : 'غير محدد');
        } else {
          answerDisplay =
            item.answerText?.trim() ||
            (isEnglish
              ? 'Open answer (teacher discretion)'
              : 'إجابة مفتوحة حسب تقدير المعلم');
        }
        blocks.push(
          makeParagraph(
            [
              makeRun(`${iNum}) `, isEnglish, { size: 22 }),
              ...makeMathRuns(answerDisplay, isEnglish, {
                size: 22,
                numeralSystem: sys,
              }),
            ],
            isEnglish
          )
        );
      });
    }
  });

  return blocks;
}

export function buildExamDocxDocument(
  rawExam: ExamDocument,
  includeAnswerKey = false,
  colorMode: ExamPrintColorMode = 'color'
): Document {
  const exam = applyColorModeToExam(rawExam, colorMode);
  const { header, questions } = exam;
  const isEnglish = getExamLanguage(header) === 'en';
  const sys = isEnglish ? 'western' : header.numeralSystem;
  const fontOption = getExamFontOption(exam.pageFontFamily);
  const baseFont = isEnglish
    ? fontOption.docxEnglishFont
    : fontOption.docxArabicFont;
  const headerFontOption = getHeaderFontOption(header.fontFamily);
  const headerFont =
    headerFontOption.id !== 'default' && headerFontOption.docxFont
      ? headerFontOption.docxFont
      : baseFont;
  const { makeRun, makeMathRuns } = createDocxTextHelpers(baseFont);
  const { makeRun: makeHeaderRun } = createDocxTextHelpers(headerFont);
  const totalMarks = calculateTotalMarks(questions);
  const { docxMetrics } = estimateExamVisualDensity(exam);
  const hPad = docxMetrics.headerCellMarginTopBottom;
  const hSpacing = Math.max(
    10,
    Math.round(docxMetrics.paragraphSpacingAfter * 0.5)
  );

  const design = exam.templateDesign;
  const borderHex = design
    ? hexToDocxColor(design.palette.borderColor, '000000')
    : '000000';
  const primaryHex = design
    ? hexToDocxColor(design.palette.primaryColor, '000000')
    : '000000';
  const headerBgHex = design
    ? hexToDocxColor(design.palette.headerBgColor, 'FFFFFF')
    : 'FFFFFF';
  const headerTextHex = design
    ? hexToDocxColor(design.palette.headerTextColor, '000000')
    : '000000';
  const questionBgHex = design
    ? hexToDocxColor(design.palette.questionHeaderBgColor, 'F8FAFC')
    : 'F8FAFC';
  const tableHeaderBgHex = design
    ? hexToDocxColor(design.palette.tableHeaderBgColor, 'F1F5F9')
    : 'F1F5F9';

  const pageBorderMode = exam.pageBorderStyle ?? (design ? 'single' : 'double');
  const outerBorder =
    pageBorderMode === 'none'
      ? BORDER_NONE
      : pageBorderMode === 'double'
        ? makeDocxBorder(BorderStyle.DOUBLE, 12, borderHex)
        : pageBorderMode === 'thick'
          ? makeDocxBorder(BorderStyle.SINGLE, 18, borderHex)
          : makeDocxBorder(BorderStyle.SINGLE, 8, borderHex);
  const innerBorder = makeDocxBorder(BorderStyle.SINGLE, 8, borderHex);
  const headerTopRowBorder = design ? outerBorder : makeDocxBorder(BorderStyle.DOUBLE, 12, borderHex);

  const dividerMode = design?.headerLayout.dividerStyle ?? 'solid';
  const headerDividerBorder =
    dividerMode === 'none'
      ? BORDER_NONE
      : dividerMode === 'dashed'
        ? makeDocxBorder(BorderStyle.DASHED, 8, borderHex)
        : dividerMode === 'double'
          ? makeDocxBorder(BorderStyle.DOUBLE, 12, borderHex)
          : makeDocxBorder(BorderStyle.SINGLE, 10, borderHex);

  const useDefaultFallback = design
    ? design.useDefaultInstitutionalFallback === true
    : true;
  const layoutStructure = design?.layoutStructure ?? 'fused_box';
  const headerVariant = design?.headerLayout.variant ?? 'three_column_classic';
  const emblemPlacement = design?.headerLayout.emblemPlacement ?? 'center';
  const institutionalAlignment =
    design?.headerLayout.institutionalAlignment ?? 'center';
  const showColumnDividers = design?.headerLayout.showColumnDividers ?? false;
  const showHeaderBoxBorder = design?.headerLayout.showHeaderBoxBorder ?? false;
  const studentBarStyle = design?.headerLayout.studentBarStyle ?? 'inline_bar';
  const secondaryEmblemUrl = design?.headerLayout.secondaryEmblemUrl;
  const secondaryEmblemAspectRatio =
    design?.headerLayout.secondaryEmblemAspectRatio;
  const containerStyle = design?.questionLayout.containerStyle ?? 'table_grid';
  const promptHeaderStyle = design?.questionLayout.promptHeaderStyle ?? 'underline';
  const subItemsColumns = design?.questionLayout.subItemsColumns ?? 1;
  const showNumbersColumn = design?.questionLayout.showNumbersColumn ?? true;
  const showMarksColumn = design?.questionLayout.showMarksColumn ?? true;
  const showInstructionHeaderRow = design
    ? (design.questionLayout.showInstructionHeaderRow ??
      Boolean(header.instructionText.trim()))
    : true;
  const questionNumberStyle =
    design?.questionLayout.questionNumberStyle ?? 'short_q';
  const subItemNumberStyle =
    design?.questionLayout.subItemNumberStyle ?? 'paren';
  const mcqChoicesLayout =
    design?.questionLayout.mcqChoicesLayout ?? 'inline_parens';
  const stripedRows = design?.questionLayout.stripedRows ?? false;
  const footerLayout = design?.footerLayout;

  const instDocxAlign =
    institutionalAlignment === 'start'
      ? AlignmentType.START
      : institutionalAlignment === 'end'
        ? AlignmentType.END
        : AlignmentType.CENTER;

  const countryText = formatNumber(
    header.country ||
      (useDefaultFallback
        ? isEnglish
          ? 'Republic of Yemen'
          : 'الجمهورية اليمنية'
        : ''),
    sys
  );
  const ministryText = formatNumber(
    header.ministry ||
      (useDefaultFallback
        ? isEnglish
          ? 'Ministry of Education'
          : 'وزارة التربية والتعليم'
        : ''),
    sys
  );
  const directorateText = formatNumber(header.directorate, sys);
  const schoolText = formatNumber(header.schoolName, sys);

  const openingText = design
    ? (design.openingPhrase ?? '').trim()
    : isEnglish
      ? 'In the Name of Allah'
      : 'بسم الله الرحمن الرحيم';

  const academicYearDisplay = header.academicYear?.trim()
    ? isEnglish
      ? /academic|year|العام الدراسي/i.test(header.academicYear)
        ? formatNumber(header.academicYear, sys)
        : `Academic Year ${formatNumber(header.academicYear, sys)}`
      : formatNumber(
          header.academicYear.includes('العام الدراسي')
            ? header.academicYear
            : `العام الدراسي ${header.academicYear}`,
          sys
        )
    : '';

  const buildImageLogoParagraphs = (
    url?: string,
    aspectRatioHint?: number
  ): Paragraph[] => {
    if (!header.showEmblem || !url || emblemPlacement === 'none') {
      return [];
    }
    const match = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(url);
    if (!match) return [];
    const binaryStr = atob(match[2]);
    const bytes = new Uint8Array(binaryStr.length);
    for (let b = 0; b < binaryStr.length; b += 1) {
      bytes[b] = binaryStr.charCodeAt(b);
    }
    const ratio = Math.max(0.35, Math.min(3, aspectRatioHint || 1));
    let targetH = 36;
    let targetW = Math.round(targetH * ratio);
    if (targetW > 72) {
      targetW = 72;
      targetH = Math.max(20, Math.round(targetW / ratio));
    }
    const imgType = match[1].toLowerCase() === 'png' ? 'png' : 'jpg';
    return [
      makeParagraph(
        [
          new ImageRun({
            type: imgType,
            data: bytes,
            transformation: { width: targetW, height: targetH },
          }),
        ],
        isEnglish,
        {
          alignment: AlignmentType.CENTER,
          spacingBefore: 0,
          spacingAfter: Math.max(10, Math.round(hSpacing * 0.6)),
        }
      ),
    ];
  };

  const buildEmblemParagraphs = (): Paragraph[] =>
    buildImageLogoParagraphs(header.emblemUrl, header.emblemAspectRatio);

  const buildSecondaryEmblemParagraphs = (): Paragraph[] =>
    buildImageLogoParagraphs(secondaryEmblemUrl, secondaryEmblemAspectRatio);

  const buildInstitutionalParagraphs = (
    align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.CENTER
  ): Paragraph[] => {
    const out: Paragraph[] = [];
    if (countryText) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(countryText, isEnglish, {
              bold: true,
              size: docxMetrics.headerHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: align, spacingBefore: 0, spacingAfter: hSpacing }
        )
      );
    }
    if (ministryText) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(ministryText, isEnglish, {
              bold: true,
              size: docxMetrics.smallHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: align, spacingBefore: 0, spacingAfter: hSpacing }
        )
      );
    }
    if (directorateText) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(directorateText, isEnglish, {
              size: docxMetrics.smallHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: align, spacingBefore: 0, spacingAfter: hSpacing }
        )
      );
    }
    if (schoolText) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(schoolText, isEnglish, {
              bold: true,
              size: docxMetrics.smallHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: align, spacingBefore: 0, spacingAfter: 0 }
        )
      );
    }
    return out.length > 0
      ? out
      : [makeParagraph([makeHeaderRun('', isEnglish)], isEnglish, { spacingBefore: 0, spacingAfter: 0 })];
  };

  const buildStudentFieldBlocks = (textColor = headerTextHex): (Paragraph | Table)[] => {
    if (design && design.headerLayout.studentFields.length > 0) {
      if (studentBarStyle === 'bordered_cells') {
        return [
          new Table({
            visuallyRightToLeft: !isEnglish,
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: {
              top: innerBorder,
              bottom: innerBorder,
              left: innerBorder,
              right: innerBorder,
              insideHorizontal: innerBorder,
              insideVertical: innerBorder,
            },
            rows: design.headerLayout.studentFields.map((field) => {
              const display = field.showDottedLine
                ? `${formatNumber(field.label, sys)} ...................`.trim()
                : `${formatNumber(field.label, sys)} ${formatNumber(field.value, sys)}`.trim();
              return new TableRow({
                children: [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    margins: { top: 35, bottom: 35, right: 80, left: 80 },
                    children: [
                      makeParagraph(
                        [
                          makeHeaderRun(display, isEnglish, {
                            bold: true,
                            size: docxMetrics.smallHalfPt,
                            color: textColor,
                          }),
                        ],
                        isEnglish,
                        { spacingBefore: 0, spacingAfter: 0 }
                      ),
                    ],
                  }),
                ],
              });
            }),
          }),
        ];
      }

      return design.headerLayout.studentFields.map((field, idx, arr) => {
        const display = field.showDottedLine
          ? `${formatNumber(field.label, sys)} .........................`.trim()
          : `${formatNumber(field.label, sys)} ${formatNumber(field.value, sys)}`.trim();
        return makeParagraph(
          [
            makeHeaderRun(display, isEnglish, {
              bold: true,
              size: docxMetrics.smallHalfPt,
              color: textColor,
            }),
          ],
          isEnglish,
          {
            spacingBefore: 0,
            spacingAfter: idx === arr.length - 1 ? 0 : hSpacing,
          }
        );
      });
    }

    const sec = /^\(\s*\)$/.test(header.sectionLabel)
      ? '(     )'
      : header.sectionLabel;
    const gradeRaw = isEnglish
      ? `Grade : ${header.grade} ${sec}`.trim()
      : `الصف : ${header.grade} ${sec}`.trim();

    return [
      makeParagraph(
        [
          makeHeaderRun(
            isEnglish
              ? 'Name : ...................................'
              : 'الاسم : ....................................',
            isEnglish,
            { bold: true, size: docxMetrics.smallHalfPt, color: textColor }
          ),
        ],
        isEnglish,
        { spacingBefore: 0, spacingAfter: hSpacing }
      ),
      makeParagraph(
        [
          makeHeaderRun(formatNumber(gradeRaw, sys), isEnglish, {
            bold: true,
            size: docxMetrics.smallHalfPt,
            color: textColor,
          }),
        ],
        isEnglish,
        { spacingBefore: 0, spacingAfter: hSpacing }
      ),
      makeParagraph(
        [
          makeHeaderRun(
            formatNumber(
              isEnglish
                ? `Subject: ${header.subject}`
                : `المادة: ${header.subject}`,
              sys
            ),
            isEnglish,
            { bold: true, size: docxMetrics.smallHalfPt, color: textColor }
          ),
        ],
        isEnglish,
        { spacingBefore: 0, spacingAfter: hSpacing }
      ),
      makeParagraph(
        [
          makeHeaderRun(
            isEnglish
              ? `Model : ${formatNumber(header.modelLabel, sys)}`
              : `النموذج : ${formatNumber(header.modelLabel, sys)}`,
            isEnglish,
            { bold: true, size: docxMetrics.smallHalfPt, color: textColor }
          ),
        ],
        isEnglish,
        { spacingBefore: 0, spacingAfter: hSpacing }
      ),
      makeParagraph(
        [
          makeHeaderRun(
            isEnglish
              ? `Score :            / ${formatNumber(totalMarks, sys)}`
              : `الدرجة :            \\ ${formatNumber(totalMarks, sys)}`,
            isEnglish,
            { bold: true, size: docxMetrics.smallHalfPt, color: textColor }
          ),
        ],
        isEnglish,
        { spacingBefore: 0, spacingAfter: 0 }
      ),
    ];
  };

  const buildHorizontalStudentBarCellContent = (): (Paragraph | Table)[] => {
    const fields =
      design && design.headerLayout.studentFields.length > 0
        ? design.headerLayout.studentFields.map((f) =>
            f.showDottedLine
              ? `${formatNumber(f.label, sys)} .................`
              : `${formatNumber(f.label, sys)} ${formatNumber(f.value, sys)}`.trim()
          )
        : [
            isEnglish ? 'Name: ...................' : 'الاسم: ....................',
            `${isEnglish ? 'Grade:' : 'الصف:'} ${formatNumber(header.grade, sys)}`,
            `${isEnglish ? 'Subject:' : 'المادة:'} ${formatNumber(header.subject, sys)}`,
            `${isEnglish ? 'Model:' : 'النموذج:'} ${formatNumber(header.modelLabel, sys)}`,
          ];

    if (studentBarStyle === 'bordered_cells' && fields.length > 0) {
      const colPct = Math.floor(100 / Math.min(4, fields.length));
      const rows: TableRow[] = [];
      for (let i = 0; i < fields.length; i += 4) {
        const slice = fields.slice(i, i + 4);
        rows.push(
          new TableRow({
            children: slice.map(
              (text) =>
                new TableCell({
                  width: { size: colPct, type: WidthType.PERCENTAGE },
                  shading: { fill: questionBgHex },
                  margins: { top: 55, bottom: 55, right: 80, left: 80 },
                  borders: {
                    top: innerBorder,
                    bottom: innerBorder,
                    left: innerBorder,
                    right: innerBorder,
                  },
                  children: [
                    makeParagraph(
                      [
                        makeHeaderRun(text, isEnglish, {
                          bold: true,
                          size: docxMetrics.smallHalfPt,
                          color: primaryHex,
                        }),
                      ],
                      isEnglish,
                      {
                        alignment: AlignmentType.CENTER,
                        spacingBefore: 0,
                        spacingAfter: 0,
                      }
                    ),
                  ],
                })
            ),
          })
        );
      }
      return [
        new Table({
          visuallyRightToLeft: !isEnglish,
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          rows,
        }),
      ];
    }

    return [
      makeParagraph(
        [
          makeHeaderRun(fields.join('     |     '), isEnglish, {
            bold: true,
            size: docxMetrics.smallHalfPt,
            color: primaryHex,
          }),
        ],
        isEnglish,
        { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 0 }
      ),
    ];
  };

  const buildCenterMetaParagraphs = (includeEmblem: boolean): Paragraph[] => {
    const out: Paragraph[] = [];
    if (includeEmblem) {
      out.push(...buildEmblemParagraphs());
    }
    if (openingText) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(openingText, isEnglish, {
              bold: true,
              size: docxMetrics.smallHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: hSpacing }
        )
      );
    }
    if (header.examTitle) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(formatNumber(header.examTitle, sys), isEnglish, {
              bold: true,
              size: docxMetrics.headerHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: hSpacing }
        )
      );
    }
    if (academicYearDisplay) {
      out.push(
        makeParagraph(
          [
            makeHeaderRun(academicYearDisplay, isEnglish, {
              bold: true,
              size: docxMetrics.smallHalfPt,
              color: headerTextHex,
            }),
          ],
          isEnglish,
          { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 0 }
        )
      );
    }
    return out.length > 0
      ? out
      : [makeParagraph([makeHeaderRun('', isEnglish)], isEnglish, { spacingBefore: 0, spacingAfter: 0 })];
  };

  const headerShading = headerBgHex !== 'FFFFFF' ? { fill: headerBgHex } : undefined;
  const separatedBoxSideBorder =
    layoutStructure === 'separated_sections'
      ? showHeaderBoxBorder
        ? innerBorder
        : BORDER_NONE
      : outerBorder;
  const separatedTopRowBorder =
    layoutStructure === 'separated_sections'
      ? showHeaderBoxBorder
        ? innerBorder
        : BORDER_NONE
      : headerTopRowBorder;
  let headerTable: Table;

  if (headerVariant === 'top_banner_student_bar') {
    const rightLogoRuns =
      emblemPlacement === 'end'
        ? buildEmblemParagraphs()
        : buildSecondaryEmblemParagraphs();
    headerTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: separatedBoxSideBorder,
        bottom:
          layoutStructure === 'separated_sections' && showHeaderBoxBorder
            ? innerBorder
            : headerDividerBorder,
        left: separatedBoxSideBorder,
        right: separatedBoxSideBorder,
        insideHorizontal: innerBorder,
        insideVertical: showColumnDividers ? innerBorder : BORDER_NONE,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 36, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [
                ...(emblemPlacement === 'start' ? buildEmblemParagraphs() : []),
                ...buildInstitutionalParagraphs(instDocxAlign),
              ],
            }),
            new TableCell({
              width: { size: 24, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 80, left: 80 },
              children:
                emblemPlacement === 'center' && buildEmblemParagraphs().length > 0
                  ? buildEmblemParagraphs()
                  : [makeParagraph([], isEnglish, { spacingBefore: 0, spacingAfter: 0 })],
            }),
            new TableCell({
              width: { size: 40, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [...rightLogoRuns, ...buildCenterMetaParagraphs(false)],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              columnSpan: 3,
              shading:
                studentBarStyle === 'bordered_cells'
                  ? undefined
                  : { fill: questionBgHex },
              margins:
                studentBarStyle === 'bordered_cells'
                  ? { top: 0, bottom: 0, right: 0, left: 0 }
                  : { top: 80, bottom: 80, right: 120, left: 120 },
              children: buildHorizontalStudentBarCellContent(),
            }),
          ],
        }),
      ],
    });
  } else if (headerVariant === 'two_column_split') {
    const splitColBorder = design
      ? showColumnDividers
        ? innerBorder
        : BORDER_NONE
      : innerBorder;
    headerTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: separatedBoxSideBorder,
        bottom:
          layoutStructure === 'separated_sections' && showHeaderBoxBorder
            ? innerBorder
            : headerDividerBorder,
        left: separatedBoxSideBorder,
        right: separatedBoxSideBorder,
        insideHorizontal: BORDER_NONE,
        insideVertical: splitColBorder,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 52, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [
                ...buildEmblemParagraphs(),
                ...buildInstitutionalParagraphs(instDocxAlign),
                ...(header.examTitle
                  ? [
                      makeParagraph(
                        [
                          makeRun(formatNumber(header.examTitle, sys), isEnglish, {
                            bold: true,
                            size: docxMetrics.headerHalfPt,
                            color: headerTextHex,
                          }),
                        ],
                        isEnglish,
                        { alignment: AlignmentType.CENTER, spacingBefore: 40, spacingAfter: 0 }
                      ),
                    ]
                  : []),
              ],
            }),
            new TableCell({
              width: { size: 48, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [
                ...buildSecondaryEmblemParagraphs(),
                ...buildStudentFieldBlocks(),
              ],
            }),
          ],
        }),
      ],
    });
  } else if (headerVariant === 'centered_emblem_compact') {
    const instLine = [countryText, ministryText, directorateText, schoolText]
      .filter(Boolean)
      .join(' · ');

    headerTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: separatedBoxSideBorder,
        bottom:
          layoutStructure === 'separated_sections' && showHeaderBoxBorder
            ? innerBorder
            : headerDividerBorder,
        left: separatedBoxSideBorder,
        right: separatedBoxSideBorder,
        insideHorizontal: innerBorder,
        insideVertical: BORDER_NONE,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [
                ...buildEmblemParagraphs(),
                ...buildSecondaryEmblemParagraphs(),
                ...(openingText
                  ? [
                      makeParagraph(
                        [
                          makeRun(openingText, isEnglish, {
                            bold: true,
                            size: docxMetrics.smallHalfPt,
                            color: headerTextHex,
                          }),
                        ],
                        isEnglish,
                        { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: hSpacing }
                      ),
                    ]
                  : []),
                ...(instLine
                  ? [
                      makeParagraph(
                        [
                          makeRun(instLine, isEnglish, {
                            size: docxMetrics.smallHalfPt,
                            color: headerTextHex,
                          }),
                        ],
                        isEnglish,
                        { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: hSpacing }
                      ),
                    ]
                  : []),
                ...buildCenterMetaParagraphs(false),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              shading:
                studentBarStyle === 'bordered_cells'
                  ? undefined
                  : { fill: questionBgHex },
              margins:
                studentBarStyle === 'bordered_cells'
                  ? { top: 0, bottom: 0, right: 0, left: 0 }
                  : { top: 80, bottom: 80, right: 120, left: 120 },
              children: buildHorizontalStudentBarCellContent(),
            }),
          ],
        }),
      ],
    });
  } else {
    // three_column_classic (default)
    headerTable = new Table({
      visuallyRightToLeft: !isEnglish,
      width: { size: 100, type: WidthType.PERCENTAGE },
      layout: TableLayoutType.FIXED,
      borders: {
        top: separatedTopRowBorder,
        bottom:
          layoutStructure === 'separated_sections' && showHeaderBoxBorder
            ? innerBorder
            : headerDividerBorder,
        left: separatedTopRowBorder,
        right: separatedTopRowBorder,
        insideHorizontal: BORDER_NONE,
        insideVertical: showColumnDividers ? innerBorder : BORDER_NONE,
      },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 34, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [
                ...(emblemPlacement === 'start' ? buildEmblemParagraphs() : []),
                ...(emblemPlacement === 'end'
                  ? buildSecondaryEmblemParagraphs()
                  : []),
                ...buildInstitutionalParagraphs(instDocxAlign),
              ],
            }),
            new TableCell({
              width: { size: 36, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 100, left: 100 },
              children: buildCenterMetaParagraphs(emblemPlacement === 'center'),
            }),
            new TableCell({
              width: { size: 30, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: headerShading,
              margins: { top: hPad, bottom: hPad, right: 120, left: 120 },
              children: [
                ...(emblemPlacement === 'end'
                  ? buildEmblemParagraphs()
                  : buildSecondaryEmblemParagraphs()),
                ...buildStudentFieldBlocks(),
              ],
            }),
          ],
        }),
      ],
    });
  }

  const cPad = docxMetrics.cellMarginTopBottom;
  const designOpts: QuestionDocxDesignOptions = {
    borderHex,
    primaryHex,
    questionBgHex,
    tableHeaderBgHex,
    promptHeaderStyle,
    subItemsColumns,
    includePrompt: true,
    subItemNumberStyle,
    mcqChoicesLayout,
  };

  const questionBlocks: (Paragraph | Table)[] = [];
  const hasInstructionText = Boolean(header.instructionText.trim());

  if (containerStyle === 'table_grid') {
    const shouldRenderThead =
      !design || (showInstructionHeaderRow && hasInstructionText);
    const bodyColPct =
      showNumbersColumn && showMarksColumn
        ? 81
        : showNumbersColumn || showMarksColumn
          ? 90
          : 100;
    const theadShading = design ? { fill: tableHeaderBgHex } : undefined;
    const tableOuterEdgeBorder =
      layoutStructure === 'separated_sections'
        ? innerBorder
        : design
          ? outerBorder
          : makeDocxBorder(BorderStyle.DOUBLE, 12, borderHex);

    const headerRowCells: TableCell[] = [];
    if (showNumbersColumn) {
      headerRowCells.push(
        new TableCell({
          width: { size: 9, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          shading: theadShading,
          borders: {
            top: tableOuterEdgeBorder,
            bottom: tableOuterEdgeBorder,
            left: isEnglish ? tableOuterEdgeBorder : innerBorder,
            right: isEnglish ? innerBorder : tableOuterEdgeBorder,
          },
          children: [
            makeParagraph(
              [
                makeRun(isEnglish ? 'Q' : 'س', isEnglish, {
                  bold: true,
                  size: docxMetrics.titleHalfPt,
                  color: primaryHex,
                }),
              ],
              isEnglish,
              { alignment: AlignmentType.CENTER, spacingBefore: 20, spacingAfter: 20 }
            ),
          ],
        })
      );
    }

    headerRowCells.push(
      new TableCell({
        width: { size: bodyColPct, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        shading: theadShading,
        borders: {
          top: tableOuterEdgeBorder,
          bottom: tableOuterEdgeBorder,
          left: !showNumbersColumn && isEnglish ? tableOuterEdgeBorder : innerBorder,
          right: !showNumbersColumn && !isEnglish ? tableOuterEdgeBorder : innerBorder,
        },
        children: [
          makeParagraph(
            [
              makeRun(formatNumber(header.instructionText, sys), isEnglish, {
                bold: true,
                size: docxMetrics.titleHalfPt,
                color: primaryHex,
              }),
            ],
            isEnglish,
            { alignment: AlignmentType.CENTER, spacingBefore: 20, spacingAfter: 20 }
          ),
        ],
      })
    );

    if (showMarksColumn) {
      headerRowCells.push(
        new TableCell({
          width: { size: 10, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          shading: theadShading,
          borders: {
            top: tableOuterEdgeBorder,
            bottom: tableOuterEdgeBorder,
            left: isEnglish ? innerBorder : tableOuterEdgeBorder,
            right: isEnglish ? tableOuterEdgeBorder : innerBorder,
          },
          children: [
            makeParagraph(
              [
                makeRun(
                  isEnglish
                    ? `M (${formatNumber(totalMarks, sys)})`
                    : `د (${formatNumber(totalMarks, sys)})`,
                  isEnglish,
                  { bold: true, size: docxMetrics.bodyHalfPt, color: primaryHex }
                ),
              ],
              isEnglish,
              { alignment: AlignmentType.CENTER, spacingBefore: 20, spacingAfter: 20 }
            ),
          ],
        })
      );
    }

    const startBorderSide = isEnglish
      ? { left: tableOuterEdgeBorder, right: innerBorder }
      : { left: innerBorder, right: tableOuterEdgeBorder };
    const endBorderSide = isEnglish
      ? { left: innerBorder, right: tableOuterEdgeBorder }
      : { left: tableOuterEdgeBorder, right: innerBorder };

    const examRows: TableRow[] = [
      ...(shouldRenderThead
        ? [new TableRow({ tableHeader: true, children: headerRowCells })]
        : []),
      ...questions.map((q, index) => {
        const qLabel = formatQuestionNumberLabel(
          index,
          questionNumberStyle,
          isEnglish,
          (v) => formatNumber(v, sys)
        );
        const marksLabel = formatNumber(q.marks, sys);
        const rowShading =
          stripedRows && index % 2 === 1 ? { fill: questionBgHex } : undefined;
        const rowTopBorder =
          !shouldRenderThead && index === 0 ? tableOuterEdgeBorder : innerBorder;
        const rowBottomBorder =
          index === questions.length - 1 ? tableOuterEdgeBorder : innerBorder;
        const cells: TableCell[] = [];

        if (showNumbersColumn) {
          cells.push(
            new TableCell({
              width: { size: 9, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.TOP,
              shading: rowShading,
              margins: { top: cPad, bottom: cPad, left: 60, right: 60 },
              borders: {
                top: rowTopBorder,
                bottom: rowBottomBorder,
                ...startBorderSide,
              },
              children: [
                makeParagraph(
                  [
                    makeRun(qLabel, isEnglish, {
                      bold: true,
                      size: docxMetrics.titleHalfPt,
                      color: primaryHex,
                    }),
                  ],
                  isEnglish,
                  { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 0 }
                ),
              ],
            })
          );
        }

        cells.push(
          new TableCell({
            width: { size: bodyColPct, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            shading: rowShading,
            margins: { top: cPad, bottom: cPad, left: 130, right: 130 },
            borders: {
              top: rowTopBorder,
              bottom: rowBottomBorder,
              left: !showNumbersColumn && isEnglish ? tableOuterEdgeBorder : innerBorder,
              right: !showNumbersColumn && !isEnglish ? tableOuterEdgeBorder : innerBorder,
            },
            children: buildQuestionContentParagraphs(
              q,
              sys,
              docxMetrics,
              isEnglish,
              baseFont,
              designOpts
            ),
          })
        );

        if (showMarksColumn) {
          cells.push(
            new TableCell({
              width: { size: 10, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
              shading: rowShading,
              margins: { top: cPad, bottom: cPad, left: 60, right: 60 },
              borders: {
                top: rowTopBorder,
                bottom: rowBottomBorder,
                ...endBorderSide,
              },
              children: [
                makeParagraph(
                  [
                    makeRun(marksLabel, isEnglish, {
                      bold: true,
                      size: docxMetrics.titleHalfPt,
                      color: primaryHex,
                    }),
                  ],
                  isEnglish,
                  { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 0 }
                ),
              ],
            })
          );
        }

        return new TableRow({
          cantSplit: docxMetrics.cantSplitRows,
          children: cells,
        });
      }),
    ];

    questionBlocks.push(
      new Table({
        visuallyRightToLeft: !isEnglish,
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.FIXED,
        rows: examRows,
      })
    );
  } else if (containerStyle === 'bordered_cards') {
    if (showInstructionHeaderRow && hasInstructionText) {
      questionBlocks.push(
        new Paragraph({
          bidirectional: !isEnglish,
          alignment: AlignmentType.CENTER,
          shading: { fill: tableHeaderBgHex },
          border: {
            top: innerBorder,
            bottom: innerBorder,
            left: innerBorder,
            right: innerBorder,
          },
          spacing: { before: 40, after: 100 },
          children: [
            makeRun(formatNumber(header.instructionText, sys), isEnglish, {
              bold: true,
              size: docxMetrics.titleHalfPt,
              color: primaryHex,
            }),
          ],
        })
      );
    }

    questions.forEach((q, index) => {
      const qLabel = formatQuestionNumberLabel(
        index,
        questionNumberStyle,
        isEnglish,
        (v) => formatNumber(v, sys)
      );
      const qNumText =
        showNumbersColumn && qLabel
          ? questionNumberStyle === 'numeric_dash' ||
            questionNumberStyle === 'numeric_dot'
            ? `${qLabel} `
            : `${qLabel}: `
          : '';
      const marksText = showMarksColumn
        ? `   (${formatNumber(q.marks, sys)} ${isEnglish ? 'pts' : 'د'})`
        : '';

      const cardRows: TableRow[] = [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading:
                promptHeaderStyle === 'shaded_bar'
                  ? { fill: questionBgHex }
                  : undefined,
              margins: { top: 70, bottom: 70, left: 130, right: 130 },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: [
                makeParagraph(
                  [
                    ...(qNumText
                      ? [
                          makeRun(qNumText, isEnglish, {
                            bold: true,
                            size: docxMetrics.titleHalfPt,
                            color: primaryHex,
                          }),
                        ]
                      : []),
                    ...makeMathRuns(q.promptTitle, isEnglish, {
                      bold: true,
                      size: docxMetrics.titleHalfPt,
                      color: primaryHex,
                      numeralSystem: sys,
                    }),
                    ...(marksText
                      ? [
                          makeRun(marksText, isEnglish, {
                            bold: true,
                            size: docxMetrics.smallHalfPt,
                            color: primaryHex,
                          }),
                        ]
                      : []),
                  ],
                  isEnglish,
                  { spacingBefore: 0, spacingAfter: 0 }
                ),
              ],
            }),
          ],
        }),
        new TableRow({
          cantSplit: docxMetrics.cantSplitRows,
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading:
                stripedRows && index % 2 === 1
                  ? { fill: questionBgHex }
                  : undefined,
              margins: { top: cPad, bottom: cPad, left: 130, right: 130 },
              borders: {
                top: innerBorder,
                bottom: innerBorder,
                left: innerBorder,
                right: innerBorder,
              },
              children: buildQuestionContentParagraphs(
                q,
                sys,
                docxMetrics,
                isEnglish,
                baseFont,
                { ...designOpts, includePrompt: false }
              ),
            }),
          ],
        }),
      ];

      questionBlocks.push(
        new Table({
          visuallyRightToLeft: !isEnglish,
          width: { size: 100, type: WidthType.PERCENTAGE },
          layout: TableLayoutType.FIXED,
          rows: cardRows,
        }),
        makeParagraph([makeRun('', isEnglish)], isEnglish, {
          spacingBefore: 0,
          spacingAfter: 70,
        })
      );
    });
  } else {
    // numbered_blocks or minimal_clean
    if (showInstructionHeaderRow && hasInstructionText) {
      questionBlocks.push(
        new Paragraph({
          bidirectional: !isEnglish,
          alignment: AlignmentType.CENTER,
          shading: { fill: tableHeaderBgHex },
          spacing: { before: 40, after: 100 },
          children: [
            makeRun(formatNumber(header.instructionText, sys), isEnglish, {
              bold: true,
              size: docxMetrics.titleHalfPt,
              color: primaryHex,
            }),
          ],
        })
      );
    }

    questions.forEach((q, index) => {
      const qLabel = formatQuestionNumberLabel(
        index,
        questionNumberStyle,
        isEnglish,
        (v) => formatNumber(v, sys)
      );
      const qNumText =
        showNumbersColumn && qLabel
          ? questionNumberStyle === 'numeric_dash' ||
            questionNumberStyle === 'numeric_dot'
            ? `${qLabel} `
            : `${qLabel}: `
          : '';
      const marksText = showMarksColumn
        ? `   (${formatNumber(q.marks, sys)} ${isEnglish ? 'pts' : 'د'})`
        : '';

      questionBlocks.push(
        new Paragraph({
          bidirectional: !isEnglish,
          alignment: AlignmentType.START,
          shading:
            promptHeaderStyle === 'shaded_bar'
              ? { fill: questionBgHex }
              : undefined,
          border:
            promptHeaderStyle === 'underline'
              ? { bottom: makeDocxBorder(BorderStyle.SINGLE, 6, primaryHex) }
              : undefined,
          spacing: { before: 90, after: docxMetrics.promptSpacingAfter },
          children: [
            ...(qNumText
              ? [
                  makeRun(qNumText, isEnglish, {
                    bold: true,
                    size: docxMetrics.titleHalfPt,
                    color: primaryHex,
                  }),
                ]
              : []),
            ...makeMathRuns(q.promptTitle, isEnglish, {
              bold: true,
              size: docxMetrics.titleHalfPt,
              color: primaryHex,
              numeralSystem: sys,
            }),
            ...(marksText
              ? [
                  makeRun(marksText, isEnglish, {
                    bold: true,
                    size: docxMetrics.smallHalfPt,
                    color: primaryHex,
                  }),
                ]
              : []),
          ],
        }),
        ...buildQuestionContentParagraphs(
          q,
          sys,
          docxMetrics,
          isEnglish,
          baseFont,
          { ...designOpts, includePrompt: false }
        )
      );

      if (containerStyle === 'numbered_blocks' && index < questions.length - 1) {
        questionBlocks.push(
          new Paragraph({
            bidirectional: !isEnglish,
            border: { bottom: makeDocxBorder(BorderStyle.SINGLE, 4, borderHex) },
            spacing: { before: 20, after: 80 },
            children: [makeRun('', isEnglish)],
          })
        );
      }
    });
  }

  const footerBlocks: (Paragraph | Table)[] = [];
  if (design && footerLayout?.showFooter) {
    const closingDisplay = footerLayout.closingText.trim()
      ? formatNumber(footerLayout.closingText, sys)
      : '';
    const hasSigs = footerLayout.signatureFields.length > 0;
    const showMarksFooter = footerLayout.showTotalMarks;

    if (closingDisplay || showMarksFooter || hasSigs) {
      if (footerLayout.showDividerLine) {
        footerBlocks.push(
          new Paragraph({
            bidirectional: !isEnglish,
            border: { top: makeDocxBorder(BorderStyle.SINGLE, 6, borderHex) },
            spacing: { before: 120, after: 40 },
            children: [makeRun('', isEnglish)],
          })
        );
      }

      if (closingDisplay || showMarksFooter) {
        const marksFooterStr = showMarksFooter
          ? `${isEnglish ? 'Total Marks:' : 'الدرجة الكلية:'} ${formatNumber(totalMarks, sys)}`
          : '';
        const combinedLine =
          closingDisplay && marksFooterStr
            ? `${closingDisplay}     —     ${marksFooterStr}`
            : closingDisplay || marksFooterStr;
        footerBlocks.push(
          makeParagraph(
            [
              makeRun(combinedLine, isEnglish, {
                bold: true,
                size: docxMetrics.smallHalfPt,
                color: '1E293B',
              }),
            ],
            isEnglish,
            {
              alignment: AlignmentType.CENTER,
              spacingBefore: footerLayout.showDividerLine ? 20 : 100,
              spacingAfter: hasSigs ? 80 : 0,
            }
          )
        );
      }

      if (hasSigs) {
        const sigPct = Math.floor(100 / footerLayout.signatureFields.length);
        footerBlocks.push(
          new Table({
            visuallyRightToLeft: !isEnglish,
            width: { size: 100, type: WidthType.PERCENTAGE },
            layout: TableLayoutType.FIXED,
            borders: {
              top: BORDER_NONE,
              bottom: BORDER_NONE,
              left: BORDER_NONE,
              right: BORDER_NONE,
              insideHorizontal: BORDER_NONE,
              insideVertical: BORDER_NONE,
            },
            rows: [
              new TableRow({
                children: footerLayout.signatureFields.map(
                  (sig) =>
                    new TableCell({
                      width: { size: sigPct, type: WidthType.PERCENTAGE },
                      margins: { top: 40, bottom: 20, right: 60, left: 60 },
                      children: [
                        makeParagraph(
                          [
                            makeRun(formatNumber(sig, sys), isEnglish, {
                              bold: true,
                              size: docxMetrics.smallHalfPt,
                              color: '0F172A',
                            }),
                          ],
                          isEnglish,
                          {
                            alignment: AlignmentType.CENTER,
                            spacingBefore: 0,
                            spacingAfter: 70,
                          }
                        ),
                        makeParagraph(
                          [
                            makeRun('.........................', isEnglish, {
                              size: docxMetrics.smallHalfPt,
                              color: '64748B',
                            }),
                          ],
                          isEnglish,
                          {
                            alignment: AlignmentType.CENTER,
                            spacingBefore: 0,
                            spacingAfter: 0,
                          }
                        ),
                      ],
                    })
                ),
              }),
            ],
          })
        );
      }
    }
  }

  const children: (Paragraph | Table)[] = [
    headerTable,
    makeParagraph([makeRun('', isEnglish)], isEnglish, {
      spacingBefore: 10,
      spacingAfter:
        layoutStructure === 'separated_sections'
          ? Math.max(80, Math.round(docxMetrics.paragraphSpacingAfter * 1.4))
          : Math.max(10, Math.round(docxMetrics.paragraphSpacingAfter * 0.4)),
    }),
    ...questionBlocks,
    ...footerBlocks,
  ];

  if (includeAnswerKey) {
    children.push(...buildAnswerKeySection(exam, isEnglish, sys, baseFont));
  }

  let docHeaders: { default: Header } | undefined;
  if (design && design.branding.watermarkType !== 'none') {
    if (
      design.branding.watermarkType === 'image' &&
      design.branding.watermarkUrl
    ) {
      const wmMatch = /^data:image\/(png|jpeg|jpg);base64,(.+)$/i.exec(
        design.branding.watermarkUrl
      );
      if (wmMatch) {
        const binaryStr = atob(wmMatch[2]);
        const bytes = new Uint8Array(binaryStr.length);
        for (let b = 0; b < binaryStr.length; b += 1) {
          bytes[b] = binaryStr.charCodeAt(b);
        }
        docHeaders = {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new ImageRun({
                    type: wmMatch[1].toLowerCase() === 'png' ? 'png' : 'jpg',
                    data: bytes,
                    transformation: { width: 260, height: 260 },
                    floating: {
                      horizontalPosition: {
                        relative: HorizontalPositionRelativeFrom.PAGE,
                        align: HorizontalPositionAlign.CENTER,
                      },
                      verticalPosition: {
                        relative: VerticalPositionRelativeFrom.PAGE,
                        align: VerticalPositionAlign.CENTER,
                      },
                      behindDocument: true,
                      allowOverlap: true,
                      wrap: { type: TextWrappingType.NONE },
                    },
                  }),
                ],
              }),
            ],
          }),
        };
      }
    } else if (
      design.branding.watermarkType === 'text' &&
      design.branding.watermarkText?.trim()
    ) {
      docHeaders = {
        default: new Header({
          children: [
            makeParagraph(
              [
                makeRun(design.branding.watermarkText.trim(), isEnglish, {
                  size: 18,
                  color: 'CBD5E1',
                  bold: true,
                }),
              ],
              isEnglish,
              { alignment: AlignmentType.CENTER, spacingBefore: 0, spacingAfter: 0 }
            ),
          ],
        }),
      };
    }
  }

  const isLandscape = exam.pageOrientation === 'landscape';
  const docPageBorders =
    layoutStructure === 'separated_sections' && pageBorderMode !== 'none'
      ? {
          pageBorders: {
            display: PageBorderDisplay.ALL_PAGES,
            offsetFrom: PageBorderOffsetFrom.PAGE,
          },
          pageBorderTop: { ...outerBorder, space: 18 },
          pageBorderBottom: { ...outerBorder, space: 18 },
          pageBorderLeft: { ...outerBorder, space: 18 },
          pageBorderRight: { ...outerBorder, space: 18 },
        }
      : undefined;

  return new Document({
    sections: [
      {
        headers: docHeaders,
        properties: {
          page: {
            size: {
              orientation: isLandscape
                ? PageOrientation.LANDSCAPE
                : PageOrientation.PORTRAIT,
            },
            margin: {
              top: docxMetrics.pageMarginTopBottomTwips,
              bottom: docxMetrics.pageMarginTopBottomTwips,
              left: docxMetrics.pageMarginSideTwips,
              right: docxMetrics.pageMarginSideTwips,
            },
            ...(docPageBorders ? { borders: docPageBorders } : {}),
          },
        },
        children,
      },
    ],
  });
}

export async function downloadExamAsDocx(
  rawExam: ExamDocument,
  includeAnswerKey = false,
  colorMode: ExamPrintColorMode = 'color'
): Promise<void> {
  const exam = await prepareExamForExport(rawExam, colorMode);
  const doc = buildExamDocxDocument(exam, includeAnswerKey, colorMode);
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const isEnglish = getExamLanguage(exam.header) === 'en';
  const safeSubject =
    exam.header.subject.trim().replace(/\s+/g, '_') ||
    (isEnglish ? 'Exam' : 'اختبار');
  const safeGrade = exam.header.grade.trim().replace(/\s+/g, '_') || '';
  const fileName = safeGrade
    ? `${safeSubject}_${safeGrade}.docx`
    : `${safeSubject}.docx`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
