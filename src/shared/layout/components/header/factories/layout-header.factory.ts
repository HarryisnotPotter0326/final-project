import { MenuItem } from 'primeng/api';

type UserMenuActions = {
  onProfile: () => void;
  onLogout: () => void;
};

export const buildUserMenuItems = (userName: string, actions: UserMenuActions): MenuItem[] => [
  {
    label: userName,
    disabled: true,
    styleClass: 'user-menu__profile',
  },
  {
    separator: true,
  },
  {
    label: '身份設定',
    icon: 'pi pi-user',
    command: actions.onProfile,
    styleClass: 'user-menu__item',
  },
  {
    label: '登出',
    icon: 'pi pi-sign-out',
    command: actions.onLogout,
    styleClass: 'user-menu__item',
    style: {
      color: '#dc2626',
      fontWeight: '700',
    },
  },
];
