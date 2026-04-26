import React from 'react';

export function Panel({ children, style }) {
  return (
    <div style={{
      background: '#14100a',
      border: '1px solid #3a2e20',
      borderRadius: 4,
      padding: 16,
      ...style,
    }}>{children}</div>
  );
}

export function ScreenHeader({ title, subtitle, right }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      marginBottom: 18,
      paddingBottom: 12,
      borderBottom: '1px solid #3a2e20',
      flexWrap: 'wrap',
      gap: 12,
    }}>
      <div>
        <h1 style={{
          fontFamily: "'Cinzel',serif",
          color: '#c9a961',
          margin: 0,
          fontSize: 28,
          letterSpacing: 4,
          textTransform: 'uppercase',
        }}>{title}</h1>
        {subtitle && <div style={{
          fontFamily: "'Crimson Text',serif",
          color: '#8a7f6e',
          fontStyle: 'italic',
          marginTop: 4,
          fontSize: 14,
        }}>{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}

export function Button({ children, onClick, primary, danger, disabled, style, type = 'button' }) {
  let bg, border, color;
  if (disabled) { bg = '#1a140e'; border = '#3a2e20'; color = '#5d5547'; }
  else if (danger) { bg = 'linear-gradient(180deg, #8b2a1f, #5c1a12)'; border = '#a3392c'; color = '#e8c878'; }
  else if (primary) { bg = 'linear-gradient(180deg, #8b6a1f, #5c4a12)'; border = '#c9a961'; color = '#fff'; }
  else { bg = '#2a2318'; border = '#4a3829'; color = '#c9a961'; }
  return (
    <button type={type} onClick={onClick} disabled={disabled} style={{
      padding: '10px 20px',
      background: bg,
      border: `1px solid ${border}`,
      color,
      borderRadius: 3,
      fontFamily: "'Cinzel',serif",
      fontSize: 12,
      letterSpacing: 2,
      textTransform: 'uppercase',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.55 : 1,
      ...style,
    }}>{children}</button>
  );
}

export function Input({ label, value, onChange, type = 'text', placeholder, autoFocus, autoComplete }) {
  return (
    <label style={{ display: 'block', marginBottom: 12 }}>
      <div style={{
        fontFamily: "'Cinzel',serif",
        fontSize: 11,
        color: '#8a7f6e',
        letterSpacing: 2,
        marginBottom: 4,
        textTransform: 'uppercase',
      }}>{label}</div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        style={{
          width: '100%',
          padding: '10px 12px',
          background: '#0d0a06',
          border: '1px solid #3a2e20',
          color: '#c9a961',
          fontSize: 14,
          fontFamily: "'Crimson Text',serif",
          borderRadius: 3,
          outline: 'none',
        }}
      />
    </label>
  );
}

export function ErrorBanner({ children }) {
  if (!children) return null;
  return (
    <div style={{
      padding: 10,
      marginBottom: 12,
      background: 'rgba(192, 57, 43, 0.15)',
      border: '1px solid #a3392c',
      borderRadius: 3,
      color: '#e8a878',
      fontFamily: "'Crimson Text',serif",
      fontSize: 13,
    }}>⚠ {children}</div>
  );
}
