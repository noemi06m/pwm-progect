const dns = require("dns");
dns.setServers(["1.1.1.1", "1.0.0.1"]);
const express = require("express");
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const cors = require("cors");
const path = require("path");
const { MongoClient, ObjectId } = require("mongodb");

const mongoURL = "mongodb+srv://noemimazzali06_db_user:gyhKKjjmYhE0A4c3@cluster0.fchb56k.mongodb.net/"; 

const app = express();
const port = 3000;

app.use(express.json());
app.use(cors());
app.use(express.static(__dirname));

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'API Fast Food',
      version: '1.0.0',
      description: 'Documentazione completa delle API REST del progetto Fast Food',
    },
    servers: [
      {
        url: 'http://localhost:3000', 
      },
    ],
  },
  apis: ['./server.js'], 
};

const swaggerDocs = swaggerJsdoc(swaggerOptions);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

/**
 * @openapi
 * /api/register:
 *   post:
 *     summary: Registrazione di un nuovo utente (Cliente o Ristoratore)
 *     tags:
 *       - Autenticazione & Utente
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - role
 *             properties:
 *               username:
 *                 type: string
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [cliente, ristoratore]
 *     responses:
 *       201:
 *         description: Registrazione completata
 *       400:
 *         description: Campi obbligatori mancanti
 *       409:
 *         description: Email già registrata
 *       500:
 *         description: Errore interno al server
 */
app.post("/api/register", async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!email || !password || !role) {
    return res.status(400).json({ message: "Tutti i campi obbligatori devono essere compilati." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");

    const existingUser = await coll.findOne({ email: email });
    if (existingUser) {
      return res.status(409).json({ message: "Email già registrata." });
    }

    const newUser = {
      username: username || "",
      email: email,
      password: password,
      role: role,
      ristorante: { menu: [] },
      carrello: { menu: [] }
    };

    const result = await coll.insertOne(newUser);
    res.status(201).json({
      message: "Registrazione completata!",
      user: {
        _id: result.insertedId,
        username: newUser.username,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error("Errore durante la registrazione:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/login:
 *   post:
 *     summary: Autenticazione utente
 *     tags:
 *       - Autenticazione & Utente
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login effettuato con successo
 *       400:
 *         description: Email o password mancanti
 *       401:
 *         description: Credenziali errate
 *       500:
 *         description: Errore interno al server
 */
app.post("/api/login", async (req, res) => {
  const email = req.body.email;
  const password = req.body.password;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: "Email e password sono obbligatorie." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email, password: password });

    if (!user) {
      return res.status(401).json({ success: false, message: "Email o password errate." });
    }

    if (!user.ristorante) {
      await coll.updateOne({ email: email }, { $set: { ristorante: { menu: [] } } });
    } else if (!Array.isArray(user.ristorante.menu)) {
      await coll.updateOne({ email: email }, { $set: { "ristorante.menu": [] } });
    }

    if (user.role === "ristoratore") {
      return res.json({
        success: true,
        role: "ristoratore",
        email: user.email,
        username: user.username,
        redirectUrl: "/piatti.html"
      });
    } else {
      return res.json({
        success: true,
        role: "cliente",
        email: user.email,
        username: user.username,
        redirectUrl: "/cliente.html"
      });
    }
  } catch (error) {
    console.error("Errore durante accesso:", error);
    res.status(500).json({ success: false, message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/utente:
 *   get:
 *     summary: Recupera i dati di un utente
 *     tags:
 *       - Autenticazione & Utente
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Utente trovato
 *       400:
 *         description: Email non specificata
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/utente", async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ message: "Email non specificata." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email });

    if (!user) {
      return res.status(404).json({ message: "Utente non trovato." });
    }
    res.status(200).json({ user: user });
  } catch (error) {
    console.error("Errore recupero utente:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/delete-account:
 *   delete:
 *     summary: Elimina un account utente
 *     tags:
 *       - Autenticazione & Utente
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Account eliminato con successo
 *       400:
 *         description: Email mancante
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.delete("/api/delete-account", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "L'indirizzo email è obbligatorio." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const result = await coll.deleteOne({ email: email });

    if (result.deletedCount === 0) {
      return res.status(404).json({ message: "Nessun utente trovato con questa email." });
    }
    res.status(200).json({ message: `L'account associato all'email ${email} è stato cancellato con successo.`, deletedEmail: email });
  } catch (error) {
    console.error("Errore durante la cancellazione:", error);
    res.status(500).json({ message: "Errore interno del server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ristorante/dettagli:
 *   post:
 *     summary: Salva o aggiorna i dettagli di un ristorante
 *     tags:
 *       - Ristoranti
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - ristorante
 *             properties:
 *               email:
 *                 type: string
 *               ristorante:
 *                 type: object
 *     responses:
 *       200:
 *         description: Dati salvati con successo
 *       400:
 *         description: Dati mancanti
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.post("/api/ristorante/dettagli", async (req, res) => {
  const { email, ristorante } = req.body;
  if (!email || !ristorante) {
    return res.status(400).json({ message: "Dati mancanti." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email });

    if (!user) {
      return res.status(404).json({ message: "Utente non trovato." });
    }

    const menuAttuale = user.ristorante?.menu || [];

    await coll.updateOne(
      { email: email },
      { 
        $set: { 
          ristorante: { 
            ...user.ristorante,
            ...ristorante, 
            menu: menuAttuale 
          } 
        } 
      }
    );

    res.status(200).json({ message: "Dati ristorante salvati correttamente!" });
  } catch (error) {
    console.error("Errore di salvataggio ristorante:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ristoranti:
 *   get:
 *     summary: Recupera l'elenco di tutti i ristoranti registrati
 *     tags:
 *       - Ristoranti
 *     responses:
 *       200:
 *         description: Elenco ristoranti restituito
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/ristoranti", async (req, res) => {
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const ristoratori = await coll.find({ 
      role: "ristoratore", 
      "ristorante.nome": { $exists: true, $ne: "" } 
    }).toArray();
    res.status(200).json(ristoratori);
  } catch (error) {
    console.error("Errore nel recupero dei ristoranti:", error);
    res.status(500).json({ message: "Errore interno al server durante il recupero dei ristoranti." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ristorante/{id}:
 *   get:
 *     summary: Recupera i dettagli di un singolo ristorante per ID
 *     tags:
 *       - Ristoranti
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Dettagli ristorante
 *       400:
 *         description: ID non valido
 *       404:
 *         description: Ristorante non trovato
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/ristorante/:id", async (req, res) => {
  const { id } = req.params;
  if (!id || !ObjectId.isValid(id)) {
    return res.status(400).json({ message: "ID ristorante non valido." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne(
      { _id: new ObjectId(id), role: "ristoratore" },
      { projection: { "password": 0 } }
    );

    if (!user || !user.ristorante) {
      return res.status(404).json({ message: "Ristorante non trovato." });
    }

    res.status(200).json({
      nome: user.ristorante.nome || "Ristorante senza nome",
      indirizzo: user.ristorante.indirizzo || "-",
      telefono: user.ristorante.telefono || "-",
      partitaIva: user.ristorante.partitaIva || "-",
      modalitaConsegna: user.ristorante.modalitaConsegna || "Non specificata",
      menu: user.ristorante.menu || []
    });
  } catch (error) {
    console.error("Errore nel recupero del ristorante:", error);
    res.status(500).json({ message: "Errore interno del server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ristoranti/search:
 *   get:
 *     summary: Cerca ristoranti con filtri vari (nome, piatto, prezzo max, allergia)
 *     tags:
 *       - Ristoranti
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: piatto
 *         schema:
 *           type: string
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *       - in: query
 *         name: allergy
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Elenco dei ristoranti filtrati
 *       500:
 *         description: Errore interno al server
 */
app.get("/api/ristoranti/search", async (req, res) => {
  const { q, piatto, maxPrice, allergy } = req.query;
  let client;

  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");

    let queryConditions = [{ role: "ristoratore" }];

    if (q && q.trim()) {
      const queryPulita = q.trim();
      queryConditions.push({
        $or: [
          { "ristorante.nome": { $regex: queryPulita, $options: "i" } },
          { "ristorante.indirizzo": { $regex: queryPulita, $options: "i" } }
        ]
      });
    }

    let elemMatchQuery = {};

    if (piatto && piatto.trim()) {
      elemMatchQuery.strMeal = { $regex: piatto.trim(), $options: "i" };
    }

    if (maxPrice && !isNaN(parseFloat(maxPrice))) {
      elemMatchQuery.price = { $lte: parseFloat(maxPrice) };
    }

    if (allergy && allergy.trim()) {
      elemMatchQuery.ingredients = { $not: { $regex: allergy.trim(), $options: "i" } };
    }

    if (Object.keys(elemMatchQuery).length > 0) {
      queryConditions.push({
        "ristorante.menu": { $elemMatch: elemMatchQuery }
      });
    }

    const finalQuery = { $and: queryConditions };
    const ristorantiFiltrati = await coll.find(finalQuery).toArray();

    res.status(200).json(ristorantiFiltrati);
  } catch (error) {
    console.error("Errore durante la ricerca ristoranti:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/meals:
 *   get:
 *     summary: Recupera tutti i piatti del catalogo globale
 *     tags:
 *       - Menù & Piatti
 *     responses:
 *       200:
 *         description: Elenco di tutti i piatti restituito
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/meals", async (req, res) => {
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("meals");
    const meals = await coll.find({}).toArray();
    res.status(200).json(meals);
  } catch (error) {
    console.error("Errore nel recupero dei piatti:", error);
    res.status(500).json({ message: "Errore interno al server durante la lettura dei piatti." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/meals/search:
 *   get:
 *     summary: Cerca piatti nel catalogo globale
 *     tags:
 *       - Menù & Piatti
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Risultato della ricerca piatti
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/meals/search", async (req, res) => {
  const { q } = req.query;
  let client;

  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("meals");

    if (!q || !q.trim()) {
      const allMeals = await coll.find({}).toArray();
      return res.status(200).json(allMeals);
    }

    const queryPulita = q.trim();
    const piattiFiltrati = await coll.find({
      $or: [
        { ingredients: { $regex: queryPulita, $options: "i" } },
        { strMeal: { $regex: queryPulita, $options: "i" } },
        { strCategory: { $regex: queryPulita, $options: "i" } }
      ]
    }).toArray();

    res.status(200).json(piattiFiltrati);
  } catch (error) {
    console.error("Errore durante la ricerca piatti:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/menu:
 *   get:
 *     summary: Recupera il menù di un ristoratore
 *     tags:
 *       - Menù & Piatti
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Menù restituito con successo
 *       400:
 *         description: Email non fornita
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 *   put:
 *     summary: Aggiorna l'intero menù e la modalità di consegna del ristorante
 *     tags:
 *       - Menù & Piatti
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *               menu:
 *                 type: array
 *                 items:
 *                   type: object
 *               modalitaConsegna:
 *                 type: string
 *     responses:
 *       200:
 *         description: Menù e modalità di consegna aggiornati
 *       400:
 *         description: Email mancante
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/menu", async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ message: "L'email dell'utente è obbligatoria." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email });

    if (!user) {
      return res.status(404).json({ message: "Utente non trovato." });
    }
    const menu = user.ristorante?.menu || [];
    res.status(200).json(menu);
  } catch (error) {
    console.error("Errore nel recupero del menù:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

app.put("/api/menu", async (req, res) => {
  const { email, menu, modalitaConsegna } = req.body;

  if (!email) {
    return res.status(400).json({ message: "Email obbligatoria." });
  }

  let client;

  try {
    client = await MongoClient.connect(mongoURL);

    const coll = client.db("fastfood").collection("users");

    const result = await coll.updateOne(
      { email: email },
      {
        $set: {
          "ristorante.menu": menu,
          "ristorante.modalitaConsegna": modalitaConsegna
        }
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "Utente non trovato." });
    }

    res.status(200).json({
      message: "Menù e modalità di consegna aggiornati con successo!",
      menu: menu,
      modalitaConsegna: modalitaConsegna
    });

  } catch (error) {
    console.error("Errore durante l'aggiornamento del menù:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/menu/aggiungi:
 *   post:
 *     summary: Aggiunge un piatto dal catalogo al menù del ristoratore
 *     tags:
 *       - Menù & Piatti
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - idPiatto
 *             properties:
 *               email:
 *                 type: string
 *               idPiatto:
 *                 type: string
 *               price:
 *                 type: number
 *     responses:
 *       200:
 *         description: Piatto aggiunto al menù
 *       400:
 *         description: Dati mancanti
 *       404:
 *         description: Piatto non trovato
 *       500:
 *         description: Errore interno del server
 */
app.post("/api/menu/aggiungi", async (req, res) => {
  const { email, idPiatto, price } = req.body;
  if (!email || !idPiatto) {
    return res.status(400).json({ message: "Email e ID del piatto sono obbligatori." });
  }
  let idQuery = new ObjectId(idPiatto);
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const db = client.db("fastfood");
    const piattoOriginale = await db.collection("meals").findOne({ _id: idQuery });

    if (!piattoOriginale) {
      return res.status(404).json({ message: "Piatto non trovato nel catalogo." });
    }

    const piattoCompleto = {
      mealId: piattoOriginale._id.toString(),
      strMeal: piattoOriginale.strMeal,
      strCategory: piattoOriginale.strCategory,
      strMealThumb: piattoOriginale.strMealThumb,
      ingredients: piattoOriginale.ingredients || [],
      price: price || "prezzo da inserire"
    };

    await db.collection("users").updateOne(
      { email: email },
      { $push: { "ristorante.menu": piattoCompleto } }
    );

    res.status(200).json({ message: "Piatto aggiunto al tuo menù con successo!" });
  } catch (error) {
    console.error("ERRORE AGGIUNTA PIATTO:", error);
    res.status(500).json({ message: "Errore interno del server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/meals/crea:
 *   post:
 *     summary: Creazione personalizzata di un nuovo piatto da parte del ristoratore
 *     tags:
 *       - Menù & Piatti
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - strMeal
 *               - strCategory
 *               - price
 *             properties:
 *               email:
 *                 type: string
 *               strMeal:
 *                 type: string
 *               strCategory:
 *                 type: string
 *               price:
 *                 type: number
 *               strMealThumb:
 *                 type: string
 *               ingredients:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       201:
 *         description: Piatto creato ed aggiunto al menù
 *       400:
 *         description: Campi obbligatori mancanti
 *       500:
 *         description: Errore interno del server
 */
app.post("/api/meals/crea", async (req, res) => {
  const { email, strMeal, strCategory, price, strMealThumb, ingredients } = req.body;
  if (!email || !strMeal || !strCategory || price === undefined) {
    return res.status(400).json({ message: "I campi Nome, Categoria, Prezzo ed Email sono obbligatori." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const db = client.db("fastfood");

    const nuovoPiatto = {
      mealId: new ObjectId().toString(),
      strMeal: strMeal,
      strCategory: strCategory,
      price: price,
      strMealThumb: strMealThumb,
      ingredients: Array.isArray(ingredients) ? ingredients : []
    };

    await db.collection("users").updateOne(
      { email: email },
      { $push: { "ristorante.menu": nuovoPiatto } }
    );

    res.status(201).json({ message: "Piatto creato e aggiunto al menù con successo!" });
  } catch (error) {
    console.error("Errore durante la creazione del piatto:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/menu/{mealId}:
 *   delete:
 *     summary: Rimuove un piatto dal menù del ristoratore
 *     tags:
 *       - Menù & Piatti
 *     parameters:
 *       - in: path
 *         name: mealId
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Piatto eliminato con successo
 *       400:
 *         description: Parametri mancanti
 *       404:
 *         description: Piatto non trovato
 *       500:
 *         description: Errore interno del server
 */
app.delete("/api/menu/:mealId", async (req, res) => {
  const { mealId } = req.params;
  const { email } = req.query;
  if (!email || !mealId) {
    return res.status(400).json({ message: "Email e mealId del piatto sono obbligatori." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const result = await coll.updateOne(
      { email: email },
      { $pull: { "ristorante.menu": { $or: [{ mealId: mealId }, { _id: mealId }] } } }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ message: "Piatto non trovato nel menù.", mealId });
    }
    res.status(200).json({ message: "Piatto eliminato con successo." });
  } catch (error) {
    console.error("Errore DELETE:", error);
    res.status(500).json({ message: "Errore interno del server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/carrello:
 *   get:
 *     summary: Recupera il carrello di un cliente
 *     tags:
 *       - Carrello
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Carrello restituito
 *       400:
 *         description: Email non specificata
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno al server
 */
app.get("/api/carrello", async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ message: "L'email dell'utente è obbligatoria." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email });

    if (!user) {
      return res.status(404).json({ message: "Utente non trovato." });
    }

    const carrello = user.carrello?.menu || [];
    res.status(200).json(carrello);
  } catch (error) {
    console.error("Errore nel recupero del carrello:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/carrello/aggiungi:
 *   post:
 *     summary: Aggiunge un piatto al carrello del cliente
 *     tags:
 *       - Carrello
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - idPiatto
 *             properties:
 *               email:
 *                 type: string
 *               idPiatto:
 *                 type: string
 *               price:
 *                 type: number
 *               nomeRistorante:
 *                 type: string
 *     responses:
 *       200:
 *         description: Piatto aggiunto al carrello
 *       400:
 *         description: Dati mancanti
 *       404:
 *         description: Piatto non trovato
 *       500:
 *         description: Errore interno del server
 */
app.post("/api/carrello/aggiungi", async (req, res) => {
  const { email, idPiatto, price, nomeRistorante } = req.body;
  if (!email || !idPiatto) {
    return res.status(400).json({ message: "Email e ID del piatto sono obbligatori." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const db = client.db("fastfood");

    let piatto = await db.collection("meals").findOne({ 
      _id: ObjectId.isValid(idPiatto) ? new ObjectId(idPiatto) : null 
    });

    if (!piatto) {
      const ristoratore = await db.collection("users").findOne(
        { "ristorante.menu.mealId": idPiatto },
        { projection: { "ristorante.menu.$": 1 } }
      );
      if (ristoratore?.ristorante?.menu?.length > 0) {
        piatto = ristoratore.ristorante.menu[0];
      }
    }

    if (!piatto) {
      return res.status(404).json({ message: "Piatto non trovato." });
    }

    const piattoCarrello = {
      mealId: piatto._id ? piatto._id.toString() : piatto.mealId,
      strMeal: piatto.strMeal,
      strCategory: piatto.strCategory || "",
      strMealThumb: piatto.strMealThumb || "",
      price: price !== undefined ? Number(price) : (piatto.price || 0),
      ristorante: nomeRistorante || "Non specificato"
    };

    await db.collection("users").updateOne(
      { email: email },
      { $push: { "carrello.menu": piattoCarrello } }
    );

    res.status(200).json({ message: "Piatto aggiunto al carrello con successo!" });
  } catch (error) {
    console.error("ERRORE AGGIUNTA PIATTO AL CARRELLO:", error);
    res.status(500).json({ message: "Errore interno del server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/carrello/rimuovi:
 *   delete:
 *     summary: Rimuove un piatto dal carrello tramite il suo indice
 *     tags:
 *       - Carrello
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - index
 *             properties:
 *               email:
 *                 type: string
 *               index:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Piatto rimosso dal carrello
 *       400:
 *         description: Parametri mancanti
 *       404:
 *         description: Carrello non trovato
 *       500:
 *         description: Errore interno del server
 */
app.delete("/api/carrello/rimuovi", async (req, res) => {
  const { email, index } = req.body;
  if (!email || index === undefined) {
    return res.status(400).json({ message: "Email ed indice sono obbligatori." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email });

    if (!user || !user.carrello || !user.carrello.menu) {
      return res.status(404).json({ message: "Carrello non trovato." });
    }

    let menu = user.carrello.menu;
    menu.splice(index, 1);

    await coll.updateOne(
      { email: email },
      { $set: { "carrello.menu": menu } }
    );

    res.status(200).json({ message: "Piatto rimosso con successo." });
  } catch (error) {
    console.error("Errore rimozione da carrello:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/carrello/svuota:
 *   delete:
 *     summary: Svuota tutti i piatti presenti nel carrello
 *     tags:
 *       - Carrello
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *     responses:
 *       200:
 *         description: Carrello svuotato con successo
 *       400:
 *         description: Email mancante
 *       500:
 *         description: Errore interno del server
 */
app.delete("/api/carrello/svuota", async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "L'email è obbligatoria." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    await coll.updateOne(
      { email: email },
      { $set: { "carrello.menu": [] } }
    );
    res.status(200).json({ message: "Carrello svuotato con successo." });
  } catch (error) {
    console.error("Errore svuotamento carrello:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ordini/crea:
 *   post:
 *     summary: Invia un nuovo ordine e svuota il carrello
 *     tags:
 *       - Ordini
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - emailCliente
 *               - piatti
 *             properties:
 *               emailCliente:
 *                 type: string
 *               ristorante:
 *                 type: string
 *               totale:
 *                 type: number
 *               piatti:
 *                 type: array
 *                 items:
 *                   type: object
 *     responses:
 *       201:
 *         description: Ordine inviato con successo
 *       400:
 *         description: Dati ordine incompleti
 *       500:
 *         description: Errore interno del server
 */
app.post("/api/ordini/crea", async (req, res) => {
  const { emailCliente, ristorante, piatti, totale } = req.body;
  if (!emailCliente || !piatti || !Array.isArray(piatti) || piatti.length === 0) {
    return res.status(400).json({ message: "Dati mancanti per la creazione dell'ordine." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const db = client.db("fastfood");

    const nomiPiatti = piatti.map(p => p.strMeal || p.nome || p);

    const nuovoOrdine = {
      emailCliente: emailCliente,
      ristorante: ristorante || "Non specificato",
      nomiPiatti: nomiPiatti,
      totale: totale || 0,
      stato: "inviato",
      dataOrdine: new Date()
    };

    const result = await db.collection("ordini").insertOne(nuovoOrdine);

    await db.collection("users").updateOne(
      { email: emailCliente },
      { 
        $push: { ordini: { _id: result.insertedId, ...nuovoOrdine } },
        $set: { "carrello.menu": [] } 
      }
    );

    res.status(201).json({
      message: "Ordine inviato con successo!",
      ordineId: result.insertedId
    });
  } catch (error) {
    console.error("Errore durante la creazione dell'ordine:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ordini/ristorante:
 *   get:
 *     summary: Recupera tutti gli ordini ricevuti da un ristorante
 *     tags:
 *       - Ordini
 *     parameters:
 *       - in: query
 *         name: ristorante
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Elenco ordini del ristorante
 *       400:
 *         description: Nome ristorante mancante
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/ordini/ristorante", async (req, res) => {
  const { ristorante } = req.query;
  if (!ristorante) {
    return res.status(400).json({ message: "Nome del ristorante obbligatorio." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("ordini");
    const ordini = await coll.find({ ristorante: ristorante }).sort({ dataOrdine: -1 }).toArray();
    res.status(200).json(ordini);
  } catch (error) {
    console.error("Errore nel recupero degli ordini:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ordini/aggiorna-stato:
 *   put:
 *     summary: Aggiorna lo stato ed il tempo di preparazione di un ordine
 *     tags:
 *       - Ordini
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - ordineId
 *               - stato
 *             properties:
 *               ordineId:
 *                 type: string
 *               stato:
 *                 type: string
 *               tempoPreparazione:
 *                 type: string
 *     responses:
 *       200:
 *         description: Ordine aggiornato con successo
 *       400:
 *         description: Parametri mancanti
 *       404:
 *         description: Ordine non trovato
 *       500:
 *         description: Errore interno del server
 */
app.put("/api/ordini/aggiorna-stato", async (req, res) => {
  const { ordineId, stato, tempoPreparazione } = req.body;

  if (!ordineId || !stato) {
    return res.status(400).json({ message: "ID ordine e stato sono obbligatori." });
  }

  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const db = client.db("fastfood");
    const filter = { _id: new ObjectId(ordineId) };
    const update = {
      $set: {
        stato: stato,
        tempoPreparazione: tempoPreparazione || "Non specificato"
      }
    };

    const result = await db.collection("ordini").updateOne(filter, update);

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "Ordine non trovato." });
    }

    await db.collection("users").updateOne(
      { "ordini._id": new ObjectId(ordineId) },
      { 
        $set: { 
          "ordini.$.stato": stato,
          "ordini.$.tempoPreparazione": tempoPreparazione || "Non specificato"
        } 
      }
    );

    res.status(200).json({ message: "Ordine aggiornato con successo!" });
  } catch (error) {
    console.error("Errore aggiornamento ordine:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/ordini/cliente:
 *   get:
 *     summary: Recupera lo storico ordini effettuati da un cliente
 *     tags:
 *       - Ordini
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Storico ordini restituito
 *       400:
 *         description: Email non specificata
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/ordini/cliente", async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ message: "L'email del cliente è obbligatoria." });
  }

  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    
    const user = await coll.findOne(
      { email: email },
      { projection: { ordini: 1 } }
    );

    if (!user) {
      return res.status(404).json({ message: "Utente non trovato." });
    }

    const ordini = user.ordini || [];
    res.status(200).json(ordini);
  } catch (error) {
    console.error("Errore recupero ordini cliente:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/metodi-pagamento:
 *   get:
 *     summary: Recupera i metodi di pagamento salvati per un utente
 *     tags:
 *       - Pagamenti
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Elenco metodi di pagamento salvati
 *       400:
 *         description: Email obbligatoria
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.get("/api/metodi-pagamento", async (req, res) => {
  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ message: "Email obbligatoria." });
  }
  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");
    const user = await coll.findOne({ email: email });

    if (!user) {
      return res.status(404).json({ message: "Utente non trovato." });
    }

    res.status(200).json(user.metodiPagamento || []);
  } catch (error) {
    console.error("Errore recupero metodi di pagamento:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

/**
 * @openapi
 * /api/metodi-pagamento/aggiungi:
 *   post:
 *     summary: Aggiunge un nuovo metodo di pagamento all'utente
 *     tags:
 *       - Pagamenti
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - metodo
 *             properties:
 *               email:
 *                 type: string
 *               metodo:
 *                 type: object
 *                 required:
 *                   - tipo
 *                 properties:
 *                   tipo:
 *                     type: string
 *                   intestatario:
 *                     type: string
 *                   numero:
 *                     type: string
 *                   scadenza:
 *                     type: string
 *     responses:
 *       201:
 *         description: Metodo di pagamento aggiunto
 *       400:
 *         description: Dati incompleti
 *       404:
 *         description: Utente non trovato
 *       500:
 *         description: Errore interno del server
 */
app.post("/api/metodi-pagamento/aggiungi", async (req, res) => {
  const { email, metodo } = req.body;
  if (!email || !metodo || !metodo.tipo) {
    return res.status(400).json({ message: "Dati di pagamento incompleti." });
  }

  let client;
  try {
    client = await MongoClient.connect(mongoURL);
    const coll = client.db("fastfood").collection("users");

    const nuovoMetodo = {
      _id: new ObjectId(),
      tipo: metodo.tipo,
      intestatario: metodo.intestatario || "",
      numeroMascherato: metodo.numero ? `**** **** **** ${metodo.numero.slice(-4)}` : "N/D",
      scadenza: metodo.scadenza || ""
    };

    const result = await coll.updateOne(
      { email: email },
      { $push: { metodiPagamento: nuovoMetodo } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "Utente non trovato." });
    }

    res.status(201).json({ message: "Metodo di pagamento aggiunto!", metodo: nuovoMetodo });
  } catch (error) {
    console.error("Errore salvataggio metodo di pagamento:", error);
    res.status(500).json({ message: "Errore interno al server." });
  } finally {
    if (client) await client.close();
  }
});

app.listen(port, () => {
  console.log(`Server attivo su http://localhost:${port}`);
});
