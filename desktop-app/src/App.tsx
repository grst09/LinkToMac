import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar } from "./components/Sidebar";
import { ThisDeviceView } from "./components/ThisDeviceView";
import { NotificationsView } from "./components/NotificationsView";
import { MessagesView } from "./components/MessagesView";
import { ContactsView } from "./components/ContactsView";
import { PhotosView } from "./components/PhotosView";
import { FilesView } from "./components/FilesView";
import { ScreenMirrorView } from "./components/ScreenMirrorView";
import { NotesView } from "./components/NotesView";
import { ClipboardView } from "./components/ClipboardView";
import { SettingsView } from "./components/SettingsView";
import { type SectionId } from "./theme/sections";
import { initConnectionListeners } from "./store/connection";
import { initNotificationListeners } from "./store/notifications";
import { initSyncSettingsListeners } from "./store/syncSettings";
import { initPhoneControlsListeners } from "./store/phoneControls";
import { useNavigationStore, clearPendingSection } from "./store/navigation";
import { initTheme } from "./store/theme";

function App() {
  const [selection, setSelection] = useState<SectionId>("device");
  const pendingMessageAddress = useNavigationStore((s) => s.pendingMessageAddress);
  const pendingSection = useNavigationStore((s) => s.pendingSection);

  useEffect(() => {
    initTheme();
    initConnectionListeners();
    initNotificationListeners();
    initSyncSettingsListeners();
    initPhoneControlsListeners();
  }, []);

  // Contacts' "Message" action sets pendingMessageAddress — switch to Messages so it can
  // consume it (open the matching thread or start composing), matching MainWindowView.swift.
  useEffect(() => {
    if (pendingMessageAddress) setSelection("messages");
  }, [pendingMessageAddress]);

  useEffect(() => {
    if (pendingSection) {
      setSelection(pendingSection);
      clearPendingSection();
    }
  }, [pendingSection]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas">
      <Sidebar selection={selection} onSelect={setSelection} />
      {/* Content floats as one soft panel on the canvas — the same "panels on a tinted
          background" structure as the design reference, rather than edge-to-edge chrome. */}
      <main className="relative my-2.5 mr-2.5 flex-1 overflow-hidden rounded-panel bg-panel shadow-panel">
        <AnimatePresence initial={false}>
          <motion.div
            key={selection}
            // Section switches happen constantly, so this stays short and subtle: a small rise
            // + fade in on a decelerating curve; the outgoing view just fades, faster than the
            // incoming one appears, so the two never visibly fight.
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] } }}
            exit={{ opacity: 0, position: "absolute", inset: 0, transition: { duration: 0.12, ease: "easeOut" } }}
            className="h-full"
          >
            {selection === "device" ? (
              <ThisDeviceView />
            ) : selection === "notifications" ? (
              <NotificationsView />
            ) : selection === "messages" ? (
              <MessagesView />
            ) : selection === "contacts" ? (
              <ContactsView />
            ) : selection === "photos" ? (
              <PhotosView />
            ) : selection === "files" ? (
              <FilesView />
            ) : selection === "mirroring" ? (
              <ScreenMirrorView />
            ) : selection === "notes" ? (
              <NotesView />
            ) : selection === "clipboard" ? (
              <ClipboardView />
            ) : (
              <SettingsView />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

export default App;
