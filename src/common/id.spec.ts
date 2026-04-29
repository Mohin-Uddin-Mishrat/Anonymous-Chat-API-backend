import { createId } from './id';

describe('createId', () => {
  it('creates prefixed opaque ids', () => {
    expect(createId('usr')).toMatch(/^usr_[A-Za-z0-9_-]+$/);
    expect(createId('room')).toMatch(/^room_[A-Za-z0-9_-]+$/);
    expect(createId('msg')).toMatch(/^msg_[A-Za-z0-9_-]+$/);
  });
});
