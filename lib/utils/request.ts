export async function readJSON<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { signal, cache: 'no-store' });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error('Data belum bisa dimuat.');
  }
  if (!response.ok) throw new Error(response.status === 401 ? 'Sesi berakhir. Masuk kembali.' : 'Data belum bisa dimuat.');
  return response.json();
}
