import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert as RNAlert } from 'react-native';
import { FeedxAlertModal, AlertButton, AlertType } from '@/components/ui/FeedxAlertModal';
import { FeedxToast, ToastTone } from '@/components/ui/FeedxToast';

export interface DialogOptions {
  type?: AlertType;
  cancelable?: boolean;
  onDismiss?: () => void;
}

interface QueuedDialog {
  title: string;
  message: string;
  buttons: AlertButton[];
  type: AlertType;
  cancelable: boolean;
  onDismiss?: () => void;
}

interface ToastState {
  visible: boolean;
  message: string;
  title?: string;
  tone: ToastTone;
  duration: number;
}

interface DialogContextValue {
  showAlert: (title: string, message?: string, buttons?: AlertButton[], options?: DialogOptions) => void;
  showToast: (message: string, tone?: ToastTone, title?: string, duration?: number) => void;
}

const DialogContext = createContext<DialogContextValue>({
  showAlert: () => {},
  showToast: () => {},
});

let globalAlertHandler: DialogContextValue['showAlert'] | null = null;
let globalToastHandler: DialogContextValue['showToast'] | null = null;

function inferAlertType(title: string, message: string, buttons?: AlertButton[]): AlertType {
  const text = `${title} ${message}`.toLowerCase();
  if (buttons?.some((b) => b.style === 'destructive')) {
    return 'warning';
  }
  if (
    /\b(error|failed|failure|invalid|unable|denied|rejected|unauthorized|cannot|couldn't|wrong|missing|expired)\b/.test(
      text
    )
  ) {
    return 'error';
  }
  if (
    /\b(success|saved|completed|credited|updated|submitted|created|deleted|published|verified|unlocked|registered|copied)\b/.test(
      text
    )
  ) {
    return 'success';
  }
  if (/\b(warning|attention|confirm|are you sure|sign out|logout|caution|unsaved)\b/.test(text)) {
    return 'warning';
  }
  return 'info';
}

/**
 * Drop-in replacement for React Native's Alert.alert that renders through
 * the centralized FEEDX FeedxAlertModal provider.
 */
export const FeedxAlert = {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: DialogOptions
  ) {
    if (globalAlertHandler) {
      globalAlertHandler(title, message, buttons, options);
      return;
    }
    // Fallback only if called before provider mounts
    RNAlert.alert(title, message, buttons as any, options);
  },
  toast(message: string, tone: ToastTone = 'info', title?: string, duration: number = 3200) {
    if (globalToastHandler) {
      globalToastHandler(message, tone, title, duration);
    }
  },
};

export function FeedxDialogProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<QueuedDialog[]>([]);
  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: '',
    tone: 'info',
    duration: 3200,
  });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const showAlert = useCallback(
    (title: string, message: string = '', buttons?: AlertButton[], options?: DialogOptions) => {
      if (!mountedRef.current) return;
      const resolvedButtons =
        buttons && buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' as const }];
      const type = options?.type ?? inferAlertType(title, message, resolvedButtons);
      const cancelable = options?.cancelable ?? true;
      setQueue((prev) => [
        ...prev,
        { title, message, buttons: resolvedButtons, type, cancelable, onDismiss: options?.onDismiss },
      ]);
    },
    []
  );

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info', title?: string, duration: number = 3200) => {
      if (!mountedRef.current) return;
      setToast({ visible: true, message, tone, title, duration });
    },
    []
  );

  useEffect(() => {
    globalAlertHandler = showAlert;
    globalToastHandler = showToast;
    return () => {
      if (globalAlertHandler === showAlert) globalAlertHandler = null;
      if (globalToastHandler === showToast) globalToastHandler = null;
    };
  }, [showAlert, showToast]);

  const currentDialog = queue[0] ?? null;

  const handleClose = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  const handleDismissToast = useCallback(() => {
    setToast((prev) => ({ ...prev, visible: false }));
  }, []);

  return (
    <DialogContext.Provider value={{ showAlert, showToast }}>
      {children}
      {currentDialog && (
        <FeedxAlertModal
          key={`${currentDialog.title}-${queue.length}`}
          visible={true}
          title={currentDialog.title}
          message={currentDialog.message}
          type={currentDialog.type}
          buttons={currentDialog.buttons}
          cancelable={currentDialog.cancelable}
          onDismiss={currentDialog.onDismiss}
          onClose={handleClose}
        />
      )}
      <FeedxToast
        visible={toast.visible}
        message={toast.message}
        title={toast.title}
        tone={toast.tone}
        duration={toast.duration}
        onDismiss={handleDismissToast}
      />
    </DialogContext.Provider>
  );
}

export const useFeedxDialog = () => useContext(DialogContext);
