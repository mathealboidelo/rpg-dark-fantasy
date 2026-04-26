import React, { useMemo, useState } from 'react';
import Game from '../Game.jsx';
import { saveGame as saveGameDb, loadSave, deleteSave as deleteSaveDb } from '../lib/api.js';

// Wrapper qui monte le composant Game en lui injectant une persistance Supabase
// scopée au (user, slot) actif. À l'intérieur de Game, les appels persistence.load/save/remove
// passent transparent par cette couche.
//
// Props :
//   user      : objet user de Supabase (au minimum { id })
//   slot      : numéro 1-5
//   slotName  : nom de la sauvegarde (optionnel)
//   onExit    : fn pour revenir à l'écran des parties
export default function GameScreen({ user, slot, slotName = null, onExit }) {
  const [saveError, setSaveError] = useState(null);

  // Construit l'objet persistance UNE SEULE FOIS. useMemo évite que Game se re-mount
  // à chaque render parent (ce qui causerait des reloads de save sauvages).
  const persistence = useMemo(() => ({
    async load() {
      try {
        const row = await loadSave(user.id, slot);
        return row?.data || null;
      } catch (e) {
        console.error('Load failed:', e);
        setSaveError('Impossible de charger la sauvegarde : ' + e.message);
        return null;
      }
    },
    async save(state) {
      try {
        // Calculer un nom dérivé pour l'aperçu si pas explicite
        const derivedName = slotName || (state.characters?.[0]?.name ? `${state.characters[0].name} & co.` : null);
        await saveGameDb(user.id, slot, derivedName, state);
        setSaveError(null);
        return true;
      } catch (e) {
        console.error('Save failed:', e);
        setSaveError('Sauvegarde échouée : ' + e.message);
        return false;
      }
    },
    async remove() {
      try {
        await deleteSaveDb(user.id, slot);
        return true;
      } catch (e) {
        console.error('Delete failed:', e);
        setSaveError('Suppression échouée : ' + e.message);
        return false;
      }
    },
  }), [user.id, slot, slotName]);

  return (
    <>
      {/* Bandeau d'erreur de save (non bloquant — le jeu continue, l'utilisateur sait) */}
      {saveError && (
        <div style={{
          position: 'fixed',
          top: 8,
          right: 8,
          zIndex: 1000,
          maxWidth: 360,
          padding: 10,
          background: 'rgba(192, 57, 43, 0.95)',
          border: '1px solid #a3392c',
          color: '#fff',
          borderRadius: 4,
          fontFamily: "'Crimson Text', serif",
          fontSize: 13,
          boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
        }}>
          ⚠ {saveError}
          <button
            onClick={() => setSaveError(null)}
            style={{
              marginLeft: 10,
              background: 'transparent',
              border: '1px solid #fff',
              color: '#fff',
              padding: '2px 8px',
              borderRadius: 2,
              cursor: 'pointer',
              fontSize: 12,
            }}
          >×</button>
        </div>
      )}
      <Game persistence={persistence} onExitToMenu={onExit} />
    </>
  );
}
