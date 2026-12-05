import Terminal from "./Terminal";

// The game's page: a terminal-style panel with the welcome box, the same as Host.printWelcome(),
// followed by the conversation between the host and the player.
export default function Home() {
  return (
    <main className="terminal">
      <Welcome />
      <Terminal />
    </main>
  );
}

function Welcome() {
  return (
    <>
      {`+======================================================+
|                                                      |
|                `}<span className="title">THE  MONTY  HALL  GAME</span>{`                |
|                                                      |
+------------------------------------------------------+
|                                                      |
|  Behind one of the doors is a brand-new CAR.         |
|  Behind every other door is a GOAT.                  |
|                                                      |
|    1. Pick a door.                                   |
|    2. The host, who knows where the car is, opens    |
|       another door to reveal a goat.                 |
|    3. Decide: STAY with your door, or SWITCH to      |
|       another closed door.                           |
|                                                      |
|  If the car is behind your final door, you win it!   |
|                                                      |
+======================================================+
`}
    </>
  );
}
