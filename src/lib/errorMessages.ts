const errorMessages: Record<string, string> = {
  FILE_NOT_FOUND: "文件不存在或路径无效。",
  INVALID_EPUB: "EPUB 文件格式不正确或已损坏。",
  DB_ERROR: "本地数据库暂时不可用。",
  WORD_NOT_FOUND: "词典中未收录该词条。",
  DICT_NOT_READY: "离线词典仍在初始化。",
  DUPLICATE_ENTRY: "该内容已存在，无需重复导入。",
  VALIDATION_ERROR: "输入参数不完整或格式有误。",
  UNKNOWN: "发生了未预期的错误。",
};

export function toUserMessage(code: string) {
  return errorMessages[code] ?? errorMessages.UNKNOWN;
}

