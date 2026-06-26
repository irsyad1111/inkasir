/**
 * Responsive utility components dan hooks untuk semua halaman admin.
 * Gunakan komponen ini untuk membuat layout yang konsisten di mobile dan desktop.
 */
import React, { useState, useEffect } from 'react';
import { Row, Col } from 'antd';

/** Hook untuk deteksi breakpoint secara reaktif */
export function useBreakpoint() {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isTablet, setIsTablet] = useState(window.innerWidth >= 768 && window.innerWidth < 1024);

  useEffect(() => {
    const handle = () => {
      setIsMobile(window.innerWidth < 768);
      setIsTablet(window.innerWidth >= 768 && window.innerWidth < 1024);
    };
    window.addEventListener('resize', handle);
    return () => window.removeEventListener('resize', handle);
  }, []);

  return { isMobile, isTablet, isDesktop: !isMobile && !isTablet };
}

/**
 * PageHeader — toolbar responsif di atas tabel.
 * Pada mobile: tumpuk vertikal; pada desktop: horizontal space-between.
 *
 * @param {ReactNode} left  — sisi kiri (Search + Filter)
 * @param {ReactNode} right — sisi kanan (Tambah button)
 */
export function PageToolbar({ left, right, style = {} }) {
  const { isMobile } = useBreakpoint();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        justifyContent: 'space-between',
        alignItems: isMobile ? 'stretch' : 'center',
        gap: isMobile ? 10 : 0,
        marginBottom: 16,
        flexWrap: 'wrap',
        ...style,
      }}
    >
      {/* Left group (search, filter) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          flex: 1,
          alignItems: 'center',
          minWidth: 0,
        }}
      >
        {left}
      </div>

      {/* Right group (CTA button) */}
      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        {right}
      </div>
    </div>
  );
}

/**
 * ResponsiveTable — wrapper untuk Ant Design Table agar bisa scroll horizontal di mobile.
 */
export function ResponsiveTable({ children, style = {} }) {
  return (
    <div
      style={{
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
        width: '100%',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * FilterRow — row filter yang responsive.
 * Pada mobile: 1 kolom; tablet: 2 kolom; desktop: auto.
 */
export function FilterRow({ children, ...rowProps }) {
  return (
    <Row gutter={[12, 12]} {...rowProps}>
      {React.Children.map(children, (child) => {
        if (!child) return null;
        // Clone setiap child Col dengan responsive span
        return React.cloneElement(child, {
          xs: 24,
          sm: 12,
          md: child.props.md || child.props.span || 6,
          lg: child.props.lg || child.props.span || 6,
          span: undefined,
        });
      })}
    </Row>
  );
}

/**
 * ResponsiveFormRow — Row di dalam Modal Form yang auto-stack pada mobile.
 */
export function ResponsiveFormRow({ children, gutter = 16 }) {
  return (
    <Row gutter={[gutter, 0]}>
      {React.Children.map(children, (child) => {
        if (!child) return null;
        const origSpan = child.props.span || 12;
        return React.cloneElement(child, {
          xs: 24,
          sm: origSpan <= 12 ? 24 : 24,
          md: origSpan,
          span: undefined,
        });
      })}
    </Row>
  );
}

/**
 * responsiveModalWidth — kembalikan lebar modal berdasarkan viewport.
 */
export function responsiveModalWidth(desktopWidth = 720) {
  if (typeof window === 'undefined') return desktopWidth;
  const vw = window.innerWidth;
  if (vw < 600) return '100%';
  if (vw < 900) return Math.min(desktopWidth, vw - 32);
  return desktopWidth;
}
