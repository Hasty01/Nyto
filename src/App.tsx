import React from 'react';
import { AppShell } from './components/AppShell';
import { BinaryCanvas } from './components/BinaryCanvas';
import { HomeView } from './components/HomeView';
import { NotesView } from './components/NotesView';
import { NytoLogo } from './components/NytoLogo';
import { SettingsView } from './components/SettingsView';
import { TasksView } from './components/TasksView';
import { ToastHost } from './components/ToastHost';
import { TodayView } from './components/TodayView';
import { NytoProvider, useNyto } from './context/NytoContext';

const NytoWorkspace: React.FC = () => {
  const { ready, activeSection } = useNyto();

  if (!ready) {
    return (
      <div
        className="min-h-[100dvh] w-full flex flex-col items-center justify-center gap-4 bg-[var(--nyto-bg)] text-[var(--nyto-text)]"
        role="status"
        aria-label="Loading NYTO"
      >
        <NytoLogo size={38} showWordmark />
        <p className="text-xs text-[var(--nyto-text-muted)]">Loading local workspace...</p>
      </div>
    );
  }

  return (
    <>
      <BinaryCanvas />
      <AppShell>
        {activeSection === 'home' && <HomeView />}
        {activeSection === 'today' && <TodayView />}
        {activeSection === 'notes' && <NotesView />}
        {activeSection === 'tasks' && <TasksView />}
        {activeSection === 'settings' && <SettingsView />}
      </AppShell>
      <ToastHost />
    </>
  );
};

export default function App() {
  return (
    <NytoProvider>
      <NytoWorkspace />
    </NytoProvider>
  );
}
