export const getToken = () => localStorage.getItem('token');
export const logout = () => localStorage.removeItem('token');
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, { method,
    headers: { 'Content-Type': 'application/json', ...(getToken() && { Authorization: `Bearer ${getToken()}` }) },
    body: body && JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
