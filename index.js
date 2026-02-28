const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const app = express();
const port = process.env.PORT || 3001;

app.use(express.json());
app.use(express.static('public'));

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'todos.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      createdAt TEXT NOT NULL
    )
  `);

  db.run(`
    INSERT OR IGNORE INTO todos (text, completed, createdAt)
    VALUES ('学习Node.js', 0, '${new Date().toISOString()}'),
           ('创建待办事项应用', 1, '${new Date().toISOString()}'),
           ('测试应用功能', 0, '${new Date().toISOString()}')
  `);
});

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/public/index.html');
});

app.get('/api/todos', (req, res) => {
  const { showCompleted } = req.query;

  let orderBy = 'createdAt DESC';
  if (showCompleted === 'false') {
    orderBy = 'completed ASC, createdAt DESC';
  } else {
    orderBy = 'completed ASC, createdAt DESC';
  }

  db.all(`SELECT * FROM todos ORDER BY ${orderBy}`, [], (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.json(rows);
    }
  });
});

app.post('/api/todos', (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: 'Text is required' });
  }

  const createdAt = new Date().toISOString();
  db.run(
    'INSERT INTO todos (text, completed, createdAt) VALUES (?, 0, ?)',
    [text, createdAt],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        db.get('SELECT * FROM todos WHERE id = ?', [this.lastID], (err, row) => {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.status(201).json(row);
          }
        });
      }
    }
  );
});

app.put('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const { text, completed } = req.body;

  db.get('SELECT * FROM todos WHERE id = ?', [id], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!row) {
      return res.status(404).json({ error: 'Todo not found' });
    }

    const updates = [];
    const values = [];

    if (text !== undefined) {
      updates.push('text = ?');
      values.push(text);
    }
    if (completed !== undefined) {
      updates.push('completed = ?');
      values.push(completed ? 1 : 0);
    }

    if (updates.length === 0) {
      return res.json(row);
    }

    values.push(id);

    db.run(
      `UPDATE todos SET ${updates.join(', ')} WHERE id = ?`,
      values,
      function(err) {
        if (err) {
          res.status(500).json({ error: err.message });
        } else {
          db.get('SELECT * FROM todos WHERE id = ?', [id], (err, updatedRow) => {
            if (err) {
              res.status(500).json({ error: err.message });
            } else {
              res.json(updatedRow);
            }
          });
        }
      }
    );
  });
});

app.delete('/api/todos/:id', (req, res) => {
  const id = parseInt(req.params.id);

  db.run('DELETE FROM todos WHERE id = ?', [id], function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(204).send();
    }
  });
});

app.post('/api/todos/new-day', (req, res) => {
  const today = new Date().toISOString().split('T')[0];
  
  db.run(
    'UPDATE todos SET createdAt = ? WHERE completed = 0',
    [today],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
      } else {
        db.all('SELECT * FROM todos WHERE completed = 0 ORDER BY createdAt DESC', [], (err, rows) => {
          if (err) {
            res.status(500).json({ error: err.message });
          } else {
            res.json({
              message: '新的一天开始啦！',
              updatedCount: this.changes,
              todos: rows
            });
          }
        });
      }
    }
  );
});

app.post('/api/todos/clear-completed', (req, res) => {
  db.run('DELETE FROM todos WHERE completed = 1', function(err) {
    if (err) {
      res.status(500).json({ error: err.message });
    } else {
      db.all('SELECT * FROM todos ORDER BY createdAt DESC', [], (err, rows) => {
        if (err) {
          res.status(500).json({ error: err.message });
        } else {
          res.json({
            message: '已清除所有已完成的任务！',
            deletedCount: this.changes,
            todos: rows
          });
        }
      });
    }
  });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`待办事项应用运行在 http://localhost:${port}`);
  console.log(`局域网访问地址: http://YOUR_IP:${port}`);
  console.log(`数据已持久化到数据库：${dbPath}`);
});
