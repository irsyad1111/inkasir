import { ConfigProvider, theme } from 'antd';

export const premiumTheme = {
  token: {
    colorPrimary: '#FF750F', // Vibrant orange
    colorInfo: '#1890ff',
    colorSuccess: '#52c41a',
    colorWarning: '#faad14',
    colorError: '#f5222d',
    borderRadius: 8, // Modern slightly rounded corners
    wireframe: false,
    fontFamily: '"Inter", "Outfit", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
    colorTextHeading: '#1f1f1f',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
  },
  components: {
    Button: {
      colorPrimary: '#FF750F',
      colorPrimaryHover: '#FF852A',
      colorPrimaryActive: '#E6680D',
      controlHeight: 40,
      controlHeightLG: 48,
      controlHeightSM: 32,
      paddingContentHorizontal: 24,
      borderRadius: 8,
      fontWeight: 600,
    },
    Input: {
      controlHeight: 40,
      borderRadius: 8,
      colorBorder: '#d9d9d9',
      hoverBorderColor: '#FF750F',
      activeBorderColor: '#FF750F',
      activeShadow: '0 0 0 2px rgba(255, 117, 15, 0.1)',
    },
    Layout: {
      bodyBg: '#f5f7fa',
      headerBg: '#ffffff',
      headerHeight: 72,
    },
    Menu: {
      itemBorderRadius: 8,
      activeBarBorderWidth: 0,
      itemMarginInline: 12,
      itemColor: '#666',
      itemHoverColor: '#FF750F',
      itemSelectedColor: '#FF750F',
      itemSelectedBg: '#fff2e8',
    },
    Card: {
      borderRadius: 16,
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.05)',
      headerFontSize: 18,
    },
    Table: {
      headerBg: '#fafafa',
      headerColor: '#1f1f1f',
      borderRadius: 12,
      borderColor: '#f0f0f0',
    }
  },
};
