import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  DialogTrigger,
} from '@fluentui/react-components';
import { DismissRegular } from '@fluentui/react-icons';
import type { PropsWithChildren, ReactNode } from 'react';

interface AppDialogProps extends PropsWithChildren {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  secondaryLabel?: string;
  actions?: ReactNode;
}

export function AppDialog({
  open,
  title,
  description,
  onClose,
  onConfirm,
  confirmLabel,
  confirmDisabled = false,
  secondaryLabel = 'Cancel',
  actions,
  children,
}: AppDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(_, data) => { if (!data.open) onClose(); }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle
            action={(
              <DialogTrigger action="close">
                <Button appearance="subtle" aria-label="Close dialog" icon={<DismissRegular />} onClick={onClose} />
              </DialogTrigger>
            )}
          >
            {title}
          </DialogTitle>
          <DialogContent>
            {description ? <p style={{ margin: '0 0 12px', color: '#475569', fontSize: 13.5 }}>{description}</p> : null}
            {children}
          </DialogContent>
          <DialogActions>
            {actions ?? (
              <>
                <Button appearance="secondary" onClick={onClose}>{secondaryLabel}</Button>
                {onConfirm && confirmLabel
                  ? <Button appearance="primary" disabled={confirmDisabled} onClick={onConfirm}>{confirmLabel}</Button>
                  : null}
              </>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
