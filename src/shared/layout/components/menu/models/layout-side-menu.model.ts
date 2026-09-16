export type LayoutSideMenuChildItem = {
  label: string;
  icon: string;
  route: string;
  accessKey?: string;
  headquartersOnly?: boolean;
};

export type LayoutSideMenuItem = {
  /** 展開狀態 key 避免 label 改字壞掉 */
  key: string;

  label: string;
  icon: string;

  /**
   * 父項是否可導頁
   * 沒 children 才會用到
   */
  route?: string;
  accessKey?: string;
  headquartersOnly?: boolean;

  children?: LayoutSideMenuChildItem[];

  /** 是否預設展開 */
  defaultExpanded?: boolean;
};
