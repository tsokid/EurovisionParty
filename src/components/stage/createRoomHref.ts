/** The link every guide page uses for "create a room" (113: greyed out while closed). */
export const CREATE_ROOM_HREF = '/?action=create';

export const isCreateRoomHref = (href: string | undefined): boolean => href === CREATE_ROOM_HREF;
