import { UPLOAD_TIMEOUT_MS, fileDisposition, fileForm, uploadTransport } from '../../src/lib/upload-file';

const NativeFormData = require('react-native/Libraries/Network/FormData').default;

const PDF = { uri: 'file:///cache/a.pdf', name: 'Đề cương.pdf', type: 'application/pdf' };

class FakeXhr {
  static last: FakeXhr;
  status = 0;
  responseText = '';
  timeout = 0;
  withCredentials = false;
  headers: Record<string, string> = {};
  opened: string[] = [];
  sent: unknown;
  onload?: () => void;
  onerror?: () => void;
  ontimeout?: () => void;

  constructor() {
    FakeXhr.last = this;
  }

  open(method: string, url: string) {
    this.opened = [method, url];
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: unknown) {
    this.sent = body;
  }
}

describe('fileDisposition', () => {
  it('carries an accented name in the encoding the server decodes', () => {
    expect(fileDisposition('Đề cương.pdf')).toBe(
      'form-data; name="file"; filename="file"; filename*=UTF-8\'\'%C4%90%E1%BB%81%20c%C6%B0%C6%A1ng.pdf',
    );
  });

  it('escapes the characters that would break the header', () => {
    expect(fileDisposition('a\'(1)*"\r\n.pdf')).toContain("UTF-8''a%27%281%29%2A%22%0D%0A.pdf");
  });
});

describe('fileForm', () => {
  const original = global.FormData;

  afterEach(() => {
    global.FormData = original;
  });

  it('keeps the local file reference and the readable name on a device', () => {
    global.FormData = NativeFormData;

    const parts = (fileForm(PDF) as unknown as { getParts(): Record<string, unknown>[] }).getParts();

    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({
      uri: PDF.uri,
      fieldName: 'file',
      headers: { 'content-type': 'application/pdf', 'content-disposition': fileDisposition(PDF.name) },
    });
  });

  it('sends the real File in a browser, under the resolved type', () => {
    const form = fileForm({ ...PDF, file: new File(['x'], 'a.pdf', { type: '' }) });

    const sent = form.get('file') as File;
    expect(sent.name).toBe('Đề cương.pdf');
    expect(sent.type).toBe('application/pdf');
  });
});

describe('uploadTransport', () => {
  const original = global.XMLHttpRequest;

  beforeEach(() => {
    global.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
  });

  afterEach(() => {
    global.XMLHttpRequest = original;
  });

  it('sends the method, headers and body, and resolves with the response', async () => {
    const body = new FormData();
    const pending = uploadTransport('https://api.test/x', {
      method: 'POST', body, credentials: 'include', headers: new Headers({ Authorization: 'Bearer t' }),
    });
    FakeXhr.last.status = 200;
    FakeXhr.last.responseText = '{"id":"1"}';
    FakeXhr.last.onload?.();

    const response = await pending;
    expect(await response.json()).toEqual({ id: '1' });
    expect(FakeXhr.last.opened).toEqual(['POST', 'https://api.test/x']);
    expect(FakeXhr.last.headers).toEqual({ authorization: 'Bearer t' });
    expect(FakeXhr.last).toMatchObject({ sent: body, withCredentials: true, timeout: UPLOAD_TIMEOUT_MS });
  });

  it('hands a refusal back as a response, so the caller can refresh or explain', async () => {
    const pending = uploadTransport('https://api.test/x');
    FakeXhr.last.status = 401;
    FakeXhr.last.onload?.();

    expect((await pending).status).toBe(401);
  });

  it('rejects when the connection drops or the upload takes too long', async () => {
    const dropped = uploadTransport('https://api.test/x');
    FakeXhr.last.onerror?.();
    await expect(dropped).rejects.toThrow('Mất kết nối');

    const slow = uploadTransport('https://api.test/x');
    FakeXhr.last.ontimeout?.();
    await expect(slow).rejects.toThrow('quá lâu');
  });
});
