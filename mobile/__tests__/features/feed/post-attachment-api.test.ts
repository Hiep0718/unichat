import { uploadPostAttachment } from '../../../src/features/feed/post-attachment-api';
import { fetchAuthorized } from '../../../src/lib/api-client';
import { fileForm, uploadTransport } from '../../../src/lib/upload-file';

jest.mock('../../../src/lib/api-client', () => ({ fetchAuthorized: jest.fn() }));
jest.mock('../../../src/lib/upload-file', () => ({ fileForm: jest.fn(() => 'FORM'), uploadTransport: jest.fn() }));

const WS = '123e4567-e89b-12d3-a456-426614174000';
const POST = '223e4567-e89b-12d3-a456-426614174000';
const FILE = { uri: 'file:///a.pdf', name: 'a.pdf', type: 'application/pdf' };

describe('uploadPostAttachment', () => {
  const request = jest.mocked(fetchAuthorized);

  beforeEach(() => jest.clearAllMocks());

  it('posts the file through the authorised client, over the transport that can read it', async () => {
    request.mockResolvedValue(new Response('{"id":"a1"}', { status: 200 }));

    const saved = await uploadPostAttachment(WS, POST, FILE);

    expect(saved).toEqual({ id: 'a1' });
    expect(fileForm).toHaveBeenCalledWith(FILE);
    expect(request).toHaveBeenCalledWith(
      `/workspaces/${WS}/discussions/${POST}/attachments`, { method: 'POST', body: 'FORM' }, uploadTransport,
    );
  });

  it('surfaces the reason the server gives', async () => {
    request.mockResolvedValue(new Response('{"detail":"Tệp đính kèm vượt quá 20 MiB"}', { status: 400 }));

    await expect(uploadPostAttachment(WS, POST, FILE)).rejects.toThrow('vượt quá 20 MiB');
  });

  it('rejects a malformed id before anything is sent', async () => {
    await expect(uploadPostAttachment('../admin', POST, FILE)).rejects.toThrow('không hợp lệ');
    expect(request).not.toHaveBeenCalled();
  });
});
