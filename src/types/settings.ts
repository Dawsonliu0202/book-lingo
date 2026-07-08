export type ReadingTheme = "day" | "night" | "eye-care" | "paper";
export type ReaderMode = "scroll" | "paginated";
export type PageTurnAnimation = "none" | "slide" | "flip";

export interface GetSettingParams {
  key: string;
}

export interface SetSettingParams {
  key: string;
  value: string;
}
