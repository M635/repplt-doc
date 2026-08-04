'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/WorkspaceProvider';
import SpaceSettingsDialog from '@/components/SpaceSettingsDialog';

// 直接以弹窗形式打开空间设置（不再需要先进页面再点「编辑空间信息」）
export default function SpaceSettingsPage() {
  const params = useParams<{ spaceId: string }>();
  const spaceId = params.spaceId;
  const router = useRouter();
  const { currentSpace } = useWorkspace();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(true);
  }, []);

  return (
    <>
      {open && currentSpace && (
        <SpaceSettingsDialog
          spaceId={spaceId}
          ownerId={currentSpace.ownerId}
          currentName={currentSpace.name}
          currentDescription={currentSpace.description || null}
          currentAllowSharing={currentSpace.allowSharing ?? true}
          onClose={() => router.replace(`/s/${spaceId}`)}
          onSaved={() => router.replace(`/s/${spaceId}`)}
        />
      )}
    </>
  );
}
