export type ReadingTheme = "day" | "night" | "eye-care" | "paper";

export interface GetSettingParams {
  key: string;
}

export interface SetSettingParams {
  key: string;
  value: string;
}

