import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '30s',
};

export default function () {
  const response = http.post(
    'http://localhost:3000/api/auth/login',
    JSON.stringify({
      email: 'solicitante@helpdesk.local',
      password: 'Solicit12345',
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );

  check(response, {
    'login respondeu com sucesso': (r) => r.status === 200,
  });

  sleep(1);
}