// Stage design-system primitives (docs/design/stage/ds.css → src/index.css).
// The animated ones (framer-motion) are in ./motion: the public pages import
// this file, and must not carry framer-motion (speed, 30 Nov).
export { Button, buttonClass } from './Button';
export type { ButtonProps, ButtonVariant, ButtonSize } from './Button';
export { Card } from './Card';
export type { CardProps, CardVariant } from './Card';
export { Chip } from './Chip';
export type { ChipProps, ChipVariant } from './Chip';
export { Flag, flagClass, flagSrc, FLAG_CODES, CSS_ONLY_FLAGS } from './Flag';
export type { FlagProps } from './Flag';
export { Entries, EntryRow } from './Entries';
export type { EntriesProps, EntryRowProps } from './Entries';
export { Stat, Stats } from './Stat';
export type { StatProps } from './Stat';
export { Avatar, avatarInitials, avatarTone, AVATAR_TONES } from './Avatar';
export type { AvatarProps } from './Avatar';
export { PointsChip, formatPoints } from './PointsChip';
export type { PointsChipProps } from './PointsChip';
export { AVATARS, SVG_AVATARS, IMAGE_AVATARS, AVATAR_IDS, AvatarArt, AvatarVisual, getAvatar, isAvatarId, isImageAvatar, randomAvatarId } from './avatars';
export type { AvatarSpec, ImageAvatarSpec, AvatarEntry, AvatarArtProps, AvatarVisualProps } from './avatars';
export { QrCode } from './QrCode';
export type { QrCodeProps } from './QrCode';
export { useTimeline } from './useTimeline';
