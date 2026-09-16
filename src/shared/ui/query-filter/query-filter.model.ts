export type QueryFilterOption = { label: string; value: any };

export type QueryFilterField =
  | {
      key: string;
      label: string;
      type: 'text';
      placeholder?: string;
      span?: 1 | 2 | 3 | 4; // 可選想佔比較寬
    }
  | {
      key: string;
      label: string;
      type: 'select';
      placeholder?: string;
      options: QueryFilterOption[];
      span?: 1 | 2 | 3 | 4;
    }
  | {
      key: string;
      label: string;
      type: 'date';
      placeholder?: string;
      dateFormat?: string;
      span?: 1 | 2 | 3 | 4;
    };
