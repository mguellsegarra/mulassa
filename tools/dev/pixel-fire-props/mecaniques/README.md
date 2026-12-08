# Pixel Fire: what each mechanic does

Plain rules, read from the code (`src/jocs/games/pixel-fire/sim.js`, `logic.js`, `bodies.js`, `pipes.js`, `slabs.js`).
How the game works: a pixel drawing sits on the board. The player taps the diable at the head of one of the queues at the
bottom; she jumps onto the belt (rotllana) that runs round the board and fires her carretilla at the first block of her
colour in each lane she passes. Her number is how many shots she has. If she comes round with shots left she waits in one
of the 5 waiting slots. All five full and one more comes back: you lose. Burn every block: you win.

Pixel Flow (the reference game) name in brackets. Level = first level with it in our numbering (`?l=<level-1>`).

| id | Now called | What it does, in plain words | Level |
| --- | --- | --- | --- |
| hooded | Diable de fum (was encaputxat) [Hidden pig] | In the queue you cannot see her colour or her number. You find out when she reaches the head of the queue | 8 |
| link | Diables enllaçats [Linked pigs] | Two diables tied together. Tap one and both go onto the belt at once, so the belt needs room for both | 14 |
| big | Bloc gegant [Big pixel] | One big block (2×2 or more) with a number: it takes that many shots of its colour before it burns | 30 |
| lock | Diable amb cadenat [Lock & key] | A padlocked diable cannot leave her queue. A key is walled in inside the drawing; burn the blocks round it until it touches the edge, then it flies over and opens the padlock | 40 |
| gate | Tanca de ratlles [Gate] | A long fence of one colour lying over part of the drawing. Shots hit the fence first, not the blocks under it. Each shot of its colour pushes it back one stretch; at zero it is gone | 55 |
| pipe | Tub de blocs [Pixel pipe] | A box with a number inside the drawing. Each time a block next to it burns, it puts a new block in the hole, until its number reaches zero. The drawing refills itself. The code already calls it a powder store (polvorí) | 70 |
| surprise | Color amagat [Surprise pixel] | Blocks that hide their colour until nothing stands between them and the edge of the board, so a diable could reach them | 85 |
| snake | Serp de foc [Snake] | Like the fence, but long and winding, coming out of a nest (the code calls it a dragon's tail). Each shot of its colour pulls it back towards its nest, uncovering what it lay on | 100 |
| egg | Ouera [Egg box] | Big eggs of one colour in a box. Each shot of its colour cracks one; after enough shots it breaks. It is a big block drawn as an egg | 134 |
| mouth | Diables dins el pou [Pig pipe] | In the queues, a hole that holds several diables. Only the front one shows; send her and the next comes out of the hole in the same place. Its number is how many are still inside | 162 |
| ice | Placa de gel [Ice] | A slab over some blocks: you cannot shoot through it. It loses one for every block burnt anywhere on the board; at zero it breaks | 190 |
| wood | Cops per obrir pas [Wood & hammer] | Nailed planks over some blocks: you cannot shoot through them. In the queues there are hammers instead of some diables; when a hammer reaches the head of its queue it strikes the planks by itself and takes one off. At zero they break | 220 |
| frozen | Diable atrapat al gel [Frozen pig] | A diable frozen in her queue, with a number. Every other diable that runs out of shots takes one off; at zero she thaws and can go | 274 |
