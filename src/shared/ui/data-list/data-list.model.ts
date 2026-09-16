// src/shared/ui/data-list/data-list.model.ts

export type DataListColumn<T> =
  | {
      header: string;
      field: keyof T | string;
      width?: string;
      render?: (row: T) => string;
      className?: (row: T) => string;
      contentClassName?: (row: T) => string;
    }
  | {
      header: string;
      render: (row: T) => string;
      width?: string;

      className?: (row: T) => string;
      contentClassName?: (row: T) => string;

      field?: never;
    };

export type DataListAction<T> = {
  label: string | ((row: T) => string);
  severity?: 'success' | 'primary' | 'secondary' | 'info' | 'warning' | 'help' | 'danger';
  onClick: (row: T) => void;
  disabled?: boolean | ((row: T) => boolean);
  disabledReason?: string | ((row: T) => string);
};
