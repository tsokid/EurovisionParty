// The create/join form over the home page, with everything it needs to make
// or enter a room (useRoom, the Supabase client, the avatar picker). The
// home page loads this file only when the form opens (speed step 6,
// 30 Nov), so a visitor who only reads the page never downloads it.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MotionConfig } from 'framer-motion';
import NameEntry, { type NameEntryData } from '../onboarding/NameEntry';
import { useRoom, SecretSaveError, WRONG_PASSWORD_ERROR } from '../../hooks/useRoom';
import { clearQrPassword } from '../../lib/qrJoin';

export interface HomeJoinFormProps {
  mode: 'create' | 'join';
  /** Room code to prefill (typed in the hero, or ?join=CODE). */
  initialRoomCode: string;
  /** The password from a lobby QR, for the join form. */
  qrPassword?: string;
  onBack: () => void;
}

export default function HomeJoinForm({ mode, initialRoomCode, qrPassword, onBack }: HomeJoinFormProps) {
  const { createRoom, joinRoom, retryRealName, isLoading, error } = useRoom();
  const { t } = useTranslation();
  const navigate = useNavigate();
  // The player row exists but the real name is not stored yet: retry only that.
  const [secretPending, setSecretPending] = useState(false);

  const handleSubmit = async (data: NameEntryData) => {
    const identity = { realName: data.realName, avatarId: data.avatarId };
    try {
      if (mode === 'create') {
        const code = await createRoom(data.name, data.emoji, data.password, identity);
        navigate(`/room/${code}`);
      } else if (data.roomCode) {
        await joinRoom(data.roomCode, data.name, data.emoji, data.password, identity);
        clearQrPassword();
        navigate(`/room/${data.roomCode.toUpperCase()}`);
      }
    } catch (err) {
      if (err instanceof SecretSaveError) setSecretPending(true);
      console.error('Failed:', err);
    }
  };

  const handleRetrySecret = async () => {
    try {
      const code = await retryRealName();
      setSecretPending(false);
      navigate(`/room/${code.toUpperCase()}`);
    } catch (err) {
      console.error('Real name still not saved:', err);
    }
  };

  // The form's avatar picker animates: reduce motion as the OS asks (as in RoomPage).
  return (
    <MotionConfig reducedMotion="user">
    <NameEntry
      mode={mode}
      onSubmit={handleSubmit}
      onBack={onBack}
      isLoading={isLoading}
      error={secretPending ? t('nameEntry.secretFailed') : error}
      initialRoomCode={initialRoomCode}
      qrPassword={qrPassword}
      passwordRejected={error === WRONG_PASSWORD_ERROR}
      onRetrySecret={secretPending ? handleRetrySecret : undefined}
    />
    </MotionConfig>
  );
}
