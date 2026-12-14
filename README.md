# Noesis

**A metacognition engine for learning from the world and noticing how you make sense of it.**

Start with a passage you read, a conversation you keep thinking about, or something you notice in daily life. Follow the question it raises, look at it from another perspective, or try something and see what happens. Over time, you can trace what shaped your understanding and what changed how you see or act.

## What you can do

- **Explore and connect.** Collect sources in the **Library**, save passages and reflections in **Annotations**, and clarify recurring ideas in **Concepts**. Use **Atlas** to explore how these ideas relate.
- **Investigate a question.** Follow it in **Inquiries**, practice a reasoning skill in the **Thinking Room**, or record a view in **Positions** with the evidence and objections that shape it.
- **Learn through experience.** Explore the consequences of a choice in **Worlds**. In **Practices**, run an experiment, build a habit, or uphold a commitment and observe what happens in daily life.
- **Create and reflect.** Make something from what you’re learning in **Works**, arrange ideas into a constellation in **Artifacts**, or use **Evolution** to see how your thinking has changed.

You can begin anywhere, leave a question open, and pick up where you left off in **My Desk**. Your records belong to you. If you choose to use **Noesis AI**, **Context Desk** lets you review the records a request will use and decide what to save from the response.

## Run locally

From the repository root, use Node.js 22.x and run:

```bash
npm ci
npm run dev
```

Open the [local demo](http://localhost:9002/demo) to explore a sample workspace without a Firebase project or an account.

### Connect Firebase

For the [signed-in workspace](http://localhost:9002), copy [`.env.example`](.env.example) to `.env.local`, fill in your Firebase web app configuration, and restart the dev server. Set `GEMINI_API_KEY` when developing contextual AI features.

## Development checks

```bash
npm run lint
npm run typecheck
npm run test:logic
npm run test:security
npm run build
```

## Project documentation

- [Product direction and roadmap](docs/NOESIS_PRODUCT_DIRECTION.md)
- [Cognitive architecture and AI boundaries](docs/cognitive-architecture/README.md)
- [Capacitor mobile setup](docs/MOBILE_CAPACITOR_SETUP.md)
