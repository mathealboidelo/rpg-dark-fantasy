import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { getSession } from './lib/api.js';
import AuthScreen from './screens/AuthScreen.jsx';
import SaveSlotsScreen from './screens/SaveSlotsScreen.jsx';
import GameScreen from './screens/GameScreen.jsx';

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSlot, setActiveSlot] = useState(null); // null = on est sur la liste, sinon on joue

  useEffect(() => {
    // Récupérer la session existante au chargement
    getSession().then(s => { setSession(s); setLoading(false); });

    // S'abonner aux changements (login, logout, refresh token)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      // Si on se déconnecte pendant qu'on joue, fermer la session de jeu
      if (!s) setActiveSlot(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#8a7f6e',
        fontFamily: "'Crimson Text',serif",
        fontStyle: 'italic',
      }}>Chargement...</div>
    );
  }

  // Pas connecté → écran d'auth
  if (!session) {
    return <AuthScreen onAuth={() => { /* la session sera mise à jour via onAuthStateChange */ }} />;
  }

  // Connecté mais pas encore choisi de slot → liste des saves
  if (activeSlot == null) {
    return (
      <SaveSlotsScreen
        user={session.user}
        onPlay={(slot, save) => setActiveSlot({ slot, save })}
        onLogout={() => setSession(null)}
      />
    );
  }

  // Slot choisi → on lance le jeu avec une persistance scopée à ce slot
  return (
    <GameScreen
      user={session.user}
      slot={activeSlot.slot}
      slotName={activeSlot.save?.name || null}
      onExit={() => setActiveSlot(null)}
    />
  );
}
