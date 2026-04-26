# Guide Supabase — Setup pas à pas

## 1. Créer le projet Supabase

1. Va sur https://supabase.com et crée un compte (gratuit, GitHub OK)
2. Clique sur **"New project"**
3. Nom du projet : `rpg-dark-fantasy` (ou ce que tu veux)
4. **Database password** : génère un mot de passe fort, **note-le quelque part**
5. Région : choisis la plus proche (Europe → Frankfurt par ex.)
6. Plan : **Free tier** suffit largement pour un projet perso
7. Clique **"Create new project"** et attends 2-3 minutes que tout se provisionne

## 2. Récupérer les clés d'API

Une fois le projet créé :

1. Dans la sidebar gauche, clique sur **⚙️ Project Settings**
2. Clique sur **API**
3. Note ces deux valeurs (tu en auras besoin dans `.env.local`) :
   - **Project URL** : `https://xxxxxxxxxxxx.supabase.co`
   - **anon public key** : `eyJhbGc...` (longue chaîne)

⚠️ La `anon key` est **publique** (elle peut être exposée côté client, c'est normal). Ne JAMAIS partager la `service_role` key, elle est admin.

## 3. Créer les tables de la base

1. Dans la sidebar gauche, clique sur **🗃️ SQL Editor**
2. Clique **"+ New query"**
3. Copie-colle le contenu du fichier `supabase_schema.sql` fourni
4. Clique **"Run"** (ou Ctrl+Entrée)
5. Tu devrais voir `Success. No rows returned`

## 4. Configurer l'authentification

1. Dans la sidebar gauche, clique sur **🔐 Authentication**
2. Onglet **Providers** → vérifie qu'**Email** est activé (par défaut oui)
3. Onglet **Email Templates** → laisse les templates par défaut pour l'instant
4. Onglet **URL Configuration** :
   - **Site URL** : `http://localhost:5173` (pour le dev local)
   - On ajoutera l'URL de production plus tard à Vercel

⚠️ **Désactiver la confirmation email pour le dev** (sinon il faudra cliquer sur un lien de confirmation reçu par mail à chaque inscription, casse-pieds en dev) :

1. **Authentication** → **Providers** → **Email**
2. Décoche **"Confirm email"**
3. Sauvegarde

(En production, tu pourras la réactiver pour la sécurité.)

## 5. Vérifier que tout marche

1. **🗃️ Table Editor** → tu dois voir 2 tables : `profiles` et `saves`
2. **🔐 Authentication → Users** → vide pour l'instant, c'est normal

✅ **Tu es prêt côté Supabase.** Reviens dans le projet React, copie l'URL et l'anon key dans le fichier `.env.local` (je détaille à l'étape suivante).
