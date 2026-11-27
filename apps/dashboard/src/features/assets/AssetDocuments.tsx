import { useEffect, useRef, useState } from 'react';
import { Button, IconButton, List, ListItem, ListItemSeparator, Modal, Skeleton, Text, formatDate, formatFileSize, useToast } from '@ixa/ui';
import type { AssetDocument } from '../../data/types';
import { useQuery } from '../../hooks/useQuery';
import { downloadBlob } from '../../lib/download';
import { api } from '../../services/api';
import styles from './Assets.module.css';

/**
 * An asset's documents as an iX ghost list: format and size under each title, download and
 * preview buttons at the end. The service report sits after a separator, as the latest record.
 */
export function AssetDocuments({ assetId }: { assetId: string }) {
  const toast = useToast();
  const { data, error } = useQuery(['asset-documents', assetId], () => api.getAssetDocuments(assetId));
  const [busy, setBusy] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ document: AssetDocument; blob: Blob } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const documents = data?.every((d) => d.assetId === assetId) ? data : undefined;

  // Only the latest request may act. Another asset, or leaving, cancels what is pending.
  const latestRequest = useRef(0);
  useEffect(() => {
    latestRequest.current++;
    setPreview(null);
    setBusy(null);
    return () => {
      latestRequest.current++;
    };
  }, [assetId]);

  // The preview's object URL is made and revoked here, so it lives exactly as long as the preview.
  useEffect(() => {
    if (!preview) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(preview.blob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);

  const fetchFile = async (document: AssetDocument, action: 'download' | 'preview') => {
    const request = ++latestRequest.current;
    setBusy(`${document.id}:${action}`);
    try {
      const blob = await api.getAssetDocumentFile(document.assetId, document.id);
      if (request !== latestRequest.current) return;
      if (action === 'download') downloadBlob(document.fileName, blob);
      else setPreview({ document, blob });
    } catch {
      if (request === latestRequest.current) toast.show({ title: 'Document not available', message: document.title, type: 'error' });
    } finally {
      if (request === latestRequest.current) setBusy(null);
    }
  };

  if (error) return <Text tone="secondary">Documents could not be loaded.</Text>;
  if (!documents) return <Skeleton shape="rect" height={120} />;
  if (documents.length === 0) return <Text tone="secondary">No documents for this asset.</Text>;

  const rows = documents.flatMap((document, index) => {
    const item = (
      <ListItem
        key={document.id}
        icon={document.id === 'service-report' ? 'maintenance-documents' : 'pdf-document'}
        label={document.title}
        description={`${document.format} · ${formatFileSize(document.sizeBytes)} · ${formatDate(new Date(document.updatedAt), { year: true })}`}
        action={
          <span className={styles.documentActions}>
            <IconButton
              icon="download"
              variant="subtle-tertiary"
              size="16"
              label={`Download ${document.title}`}
              loading={busy === `${document.id}:download`}
              onClick={() => void fetchFile(document, 'download')}
            />
            <IconButton
              icon="eye"
              variant="subtle-tertiary"
              size="16"
              label={`Preview ${document.title}`}
              loading={busy === `${document.id}:preview`}
              onClick={() => void fetchFile(document, 'preview')}
            />
          </span>
        }
      />
    );
    return index > 0 && index === documents.length - 1 ? [<ListItemSeparator key={`${document.id}-separator`} />, item] : [item];
  });

  return (
    <>
      <List variant="ghost" itemGap="none" aria-label="Documents">
        {rows}
      </List>
      <Modal
        open={preview !== null}
        onClose={() => setPreview(null)}
        size="840"
        icon="pdf-document"
        title={preview?.document.title ?? ''}
        description={preview?.document.fileName}
        footer={
          preview && (
            <>
              <Button variant="secondary" onClick={() => setPreview(null)}>
                Close
              </Button>
              <Button icon="download" onClick={() => void fetchFile(preview.document, 'download')}>
                Download
              </Button>
            </>
          )
        }
      >
        {preview && previewUrl && <iframe className={styles.documentPreview} src={previewUrl} title={preview.document.title} />}
      </Modal>
    </>
  );
}
