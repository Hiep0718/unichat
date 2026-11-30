import {
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  addAttachments,
  attachmentType,
  labelsFor,
} from '../../../src/features/feed/post-draft';

const asset = (name: string, extra: object = {}) => ({ uri: `file:///${name}`, name, size: 10, ...extra });

describe('labelsFor', () => {
  it('offers announcements to owners and editors only, as the server enforces', () => {
    expect(labelsFor('OWNER')).toContain('ANNOUNCEMENT');
    expect(labelsFor('EDITOR')).toContain('ANNOUNCEMENT');
    expect(labelsFor('VIEWER')).toEqual(['QUESTION', 'DISCUSSION']);
    expect(labelsFor(null)).toEqual(['QUESTION', 'DISCUSSION']);
  });
});

describe('attachmentType', () => {
  it('trusts a supported type', () => {
    expect(attachmentType({ name: 'a', mimeType: 'image/png' })).toBe('image/png');
  });

  it('falls back to the extension when the file manager reports a generic type', () => {
    expect(attachmentType({ name: 'Bài.PDF', mimeType: 'application/octet-stream' })).toBe('application/pdf');
    expect(attachmentType({ name: 'a.jpg' })).toBe('image/jpeg');
  });

  it('refuses what the server would refuse', () => {
    expect(attachmentType({ name: 'a.heic', mimeType: 'image/heic' })).toBeNull();
    expect(attachmentType({ name: 'khong-duoi' })).toBeNull();
  });
});

describe('addAttachments', () => {
  it('keeps earlier files and skips one picked twice', () => {
    const first = addAttachments([], [asset('a.pdf')]);
    const second = addAttachments(first.files, [asset('a.pdf'), asset('b.png')]);

    expect(second.files.map((file) => file.name)).toEqual(['a.pdf', 'b.png']);
    expect(second.rejected).toEqual([]);
  });

  it('says why each refused file was refused, and keeps the good ones', () => {
    const { files, rejected } = addAttachments([], [
      asset('a.zip'), asset('rong.txt', { size: 0 }), asset('to.pdf', { size: MAX_ATTACHMENT_BYTES + 1 }), asset('ok.pdf'),
    ]);

    expect(files.map((file) => file.name)).toEqual(['ok.pdf']);
    expect(rejected).toEqual(['a.zip: định dạng chưa được hỗ trợ', 'rong.txt: tệp rỗng', 'to.pdf: vượt quá 20 MiB']);
  });

  it('accepts a file exactly at the limit, or whose size is unknown', () => {
    const { files } = addAttachments([], [
      asset('vua.pdf', { size: MAX_ATTACHMENT_BYTES }), asset('khong-ro.pdf', { size: undefined }),
    ]);

    expect(files).toHaveLength(2);
  });

  it('stops at the number of files a post may carry', () => {
    const many = Array.from({ length: MAX_ATTACHMENTS + 1 }, (_, index) => asset(`${index}.pdf`));

    const { files, rejected } = addAttachments([], many);

    expect(files).toHaveLength(MAX_ATTACHMENTS);
    expect(rejected).toEqual([`${MAX_ATTACHMENTS}.pdf: mỗi bài tối đa ${MAX_ATTACHMENTS} tệp`]);
  });
});
