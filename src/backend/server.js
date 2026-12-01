import { openDatabase } from './database/db.js';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 3000;
const db = openDatabase();
const app = createApp({ db });

app.listen(port, () => {
  console.log(`HelpDesk Pro rodando em http://localhost:${port}`);
});
