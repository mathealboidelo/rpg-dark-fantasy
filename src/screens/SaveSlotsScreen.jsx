import React, { useEffect, useState } from 'react';
import { listSaves, deleteSave, signOut, getProfile } from '../lib/api.js';
import { Panel, Button, ScreenHeader, ErrorBanner } from '../components/UI.jsx';

const MAX_SLOTS = 5;

export default function SaveSlotsScreen({ user, onPlay, onLogout }) {
  const [saves, setSaves] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // slot à supprimer

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [s, p] = await Promise.all([listSaves(user.id), getProfile(user.id)]);
      setSaves(s);
      setProfile(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [user.id]);

  const handleLogout = async () => {
    try { await signOut(); onLogout(); }
    catch (e) { setError(e.message); }
  };

  const doDelete = async (slot) => {
    try {
      await deleteSave(user.id, slot);
      setConfirmDelete(null);
      load();
    } catch (e) { setError(e.message); }
  };

  // Construit un tableau de 5 entrées : soit la save existante, soit { slot, empty: true }
  const slots = Array.from({ length: MAX_SLOTS }, (_, i) => {
    const slot = i + 1;
    const found = saves.find(s => s.slot === slot);
    return found || { slot, empty: true };
  });

  return (
    <div style={{ minHeight: '100vh', padding: 20, background: 'radial-gradient(ellipse at top, #1a1208 0%, #0a0703 60%)' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <ScreenHeader
          title="Vos parties"
          subtitle={profile ? `Bienvenue, ${profile.username} · ${saves.length}/${MAX_SLOTS} parties` : ''}
          right={<Button onClick={handleLogout}>Déconnexion</Button>}
        />

        <ErrorBanner>{error}</ErrorBanner>

        {loading ? (
          <Panel style={{ textAlign: 'center', padding: 40, fontStyle: 'italic', color: '#8a7f6e' }}>
            Chargement...
          </Panel>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 12 }}>
            {slots.map(s => (
              <SaveSlotCard
                key={s.slot}
                slot={s}
                isConfirmingDelete={confirmDelete === s.slot}
                onConfirmDelete={() => setConfirmDelete(s.slot)}
                onCancelDelete={() => setConfirmDelete(null)}
                onDelete={() => doDelete(s.slot)}
                onPlay={() => onPlay(s.slot, s)}
              />
            ))}
          </div>
        )}

        <div style={{ marginTop: 20, textAlign: 'center', fontSize: 12, color: '#5d5547', fontStyle: 'italic', fontFamily: "'Crimson Text',serif" }}>
          Vous pouvez avoir jusqu'à {MAX_SLOTS} parties sauvegardées simultanément.
        </div>
      </div>
    </div>
  );
}

function SaveSlotCard({ slot, isConfirmingDelete, onConfirmDelete, onCancelDelete, onDelete, onPlay }) {
  const isEmpty = slot.empty;

  if (isEmpty) {
    return (
      <Panel style={{ padding: 16, opacity: 0.7, borderStyle: 'dashed' }}>
        <div style={{ fontFamily: "'Cinzel',serif", color: '#6b5c44', fontSize: 14, marginBottom: 8 }}>
          Emplacement {slot.slot}
        </div>
        <div style={{ fontFamily: "'Crimson Text',serif", color: '#8a7f6e', fontStyle: 'italic', fontSize: 13, marginBottom: 12 }}>
          Vide. Lancez une nouvelle aventure.
        </div>
        <Button primary onClick={onPlay} style={{ width: '100%' }}>+ Nouvelle partie</Button>
      </Panel>
    );
  }

  // Aperçu de la save : nombre de héros, niveau max, gold
  const data = slot.data || {};
  const chars = data.characters || [];
  const maxLvl = chars.length ? Math.max(...chars.map(c => c.level || 1)) : 0;
  const gold = data.gold ?? 0;
  const cleared = (data.clearedBattles || []).length;
  const lastUpdate = slot.updated_at ? new Date(slot.updated_at).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '';

  return (
    <Panel style={{ padding: 16 }}>
      <div style={{ fontFamily: "'Cinzel',serif", color: '#c9a961', fontSize: 14, marginBottom: 4 }}>
        Emplacement {slot.slot}
        {slot.name && <span style={{ marginLeft: 8, color: '#8a7f6e', fontSize: 12 }}>· {slot.name}</span>}
      </div>
      <div style={{ fontSize: 11, color: '#5d5547', fontStyle: 'italic', marginBottom: 10 }}>{lastUpdate}</div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 12, fontSize: 12, fontFamily: "'Crimson Text',serif" }}>
        <Stat label="Héros" value={chars.length} />
        <Stat label="Niveau max" value={maxLvl || '—'} />
        <Stat label="Or" value={gold} />
        <Stat label="Combats" value={cleared} />
      </div>

      {chars.length > 0 && (
        <div style={{ marginBottom: 12, fontSize: 11, color: '#8a7f6e', fontFamily: "'Crimson Text',serif" }}>
          {chars.map(c => c.name).join(' · ')}
        </div>
      )}

      {!isConfirmingDelete ? (
        <div style={{ display: 'flex', gap: 6 }}>
          <Button primary onClick={onPlay} style={{ flex: 1 }}>Continuer →</Button>
          <Button danger onClick={onConfirmDelete}>Suppr.</Button>
        </div>
      ) : (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: '#e8a878', flex: 1, fontFamily: "'Crimson Text',serif" }}>Effacer cette partie ?</span>
          <Button danger onClick={onDelete}>Oui</Button>
          <Button onClick={onCancelDelete}>Non</Button>
        </div>
      )}
    </Panel>
  );
}

function Stat({ label, value }) {
  return (
    <div style={{ background: '#0d0a06', border: '1px solid #3a2e20', borderRadius: 3, padding: '4px 6px', textAlign: 'center' }}>
      <div style={{ fontSize: 9, color: '#6b5c44', fontFamily: "'Cinzel',serif", letterSpacing: 1 }}>{label}</div>
      <div style={{ color: '#c9a961', fontFamily: "'Cinzel',serif", fontSize: 14 }}>{value}</div>
    </div>
  );
}
