import React, { useState } from 'react';
import { signIn, signUp } from '../lib/api.js';
import { Panel, Button, Input, ErrorBanner } from '../components/UI.jsx';

export default function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (!email || !password) { setError('Email et mot de passe requis.'); return; }
    if (mode === 'signup' && !username) { setError('Choisissez un nom d\'utilisateur.'); return; }
    if (mode === 'signup' && password.length < 6) { setError('Le mot de passe doit faire 6 caractères ou plus.'); return; }
    if (mode === 'signup' && (username.length < 3 || username.length > 20)) {
      setError('Le nom d\'utilisateur doit faire 3 à 20 caractères.');
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signin') await signIn({ email, password });
      else await signUp({ email, password, username });
      onAuth();
    } catch (e) {
      setError(e.message || 'Erreur d\'authentification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
      background: 'radial-gradient(ellipse at top, #1a1208 0%, #0a0703 60%)',
    }}>
      <div style={{ maxWidth: 420, width: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <h1 style={{
            fontFamily: "'Cinzel',serif",
            color: '#c9a961',
            margin: 0,
            fontSize: 32,
            letterSpacing: 6,
            textTransform: 'uppercase',
          }}>L'Âge des Ombres</h1>
          <div style={{
            fontFamily: "'Crimson Text',serif",
            color: '#8a7f6e',
            fontStyle: 'italic',
            marginTop: 6,
            fontSize: 14,
          }}>Un RPG dark fantasy</div>
        </div>

        <Panel style={{ padding: 24 }}>
          <div style={{ display: 'flex', gap: 0, marginBottom: 20, borderBottom: '1px solid #3a2e20' }}>
            {[['signin', 'Connexion'], ['signup', 'Inscription']].map(([k, lab]) => (
              <button
                key={k}
                onClick={() => { setMode(k); setError(''); }}
                style={{
                  flex: 1,
                  padding: '10px 0',
                  background: mode === k ? '#2a2318' : 'transparent',
                  border: 'none',
                  borderBottom: mode === k ? '2px solid #c9a961' : '2px solid transparent',
                  color: mode === k ? '#c9a961' : '#6b5c44',
                  fontFamily: "'Cinzel',serif",
                  fontSize: 12,
                  letterSpacing: 2,
                  textTransform: 'uppercase',
                  cursor: 'pointer',
                }}
              >{lab}</button>
            ))}
          </div>

          <ErrorBanner>{error}</ErrorBanner>

          {mode === 'signup' && (
            <Input
              label="Nom d'utilisateur"
              value={username}
              onChange={setUsername}
              placeholder="3-20 caractères"
              autoFocus
              autoComplete="username"
            />
          )}
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="[email protected]"
            autoFocus={mode === 'signin'}
            autoComplete="email"
          />
          <Input
            label="Mot de passe"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder={mode === 'signup' ? '6 caractères minimum' : ''}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          />

          <div style={{ marginTop: 18 }}>
            <Button primary onClick={submit} disabled={loading} style={{ width: '100%', padding: '12px 0' }}>
              {loading ? 'Chargement...' : (mode === 'signin' ? 'Se connecter →' : 'Créer mon compte →')}
            </Button>
          </div>
        </Panel>

        <div style={{
          marginTop: 14,
          textAlign: 'center',
          fontFamily: "'Crimson Text',serif",
          color: '#5d5547',
          fontSize: 12,
          fontStyle: 'italic',
        }}>
          Vos parties sont sauvegardées dans le cloud (5 emplacements max).
        </div>
      </div>
    </div>
  );
}
