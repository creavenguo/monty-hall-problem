"""Plays the game in manual mode like a person would, and checks every round against the rules.

Usage (from the project folder):
    python3 test/play_manual_mode.py                  # runs the standard sessions below
    python3 test/play_manual_mode.py <doors> <rounds> # runs one session

The game is compiled once, into a temporary folder, so the project folder stays clean.
The folder is deleted when the script ends.
In every session the player stays and switches in turn, round by round, and in round 1 types
one invalid answer at each question, which must be rejected.

Checked in every round:
  - the host never opens the player's door or the car door;
  - the result says "stayed with" or "switched to" as typed, with the right final door;
  - a loss never says the car is behind the player's final door.
Checked at the end of every session:
  - each invalid answer got the warning;
  - the summary shows the number of doors, and its numbers match the rounds played;
  - every line of the summary box has the same width.

The script finds questions and results by their exact wording, so it must be updated when that changes.
Output is piped, so colours and line rewrites (which need a real terminal) are not tested here.
"""
import glob
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile

STANDARD_SESSIONS = [(3, 10), (4, 5), (5, 3), (10, 1), (1000, 1)]  # (doors, rounds)
PROMPT = "You:  "
WARNING = "(Invalid input. Please try again.)"
PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def compile_game():
    """Compiles the game into a temporary folder and returns that folder."""
    classes = tempfile.mkdtemp(prefix="monty-hall-test-")
    sources = glob.glob(os.path.join(PROJECT, "src", "com", "creaven", "montyhallproblem", "*.java"))
    subprocess.run(["javac", "-d", classes] + sources, check=True)
    return classes


class Game:
    """The running game: reads its output up to each "You:" prompt, and sends answers."""

    def __init__(self, classes):
        self.proc = subprocess.Popen(["java", "-cp", classes, "com.creaven.montyhallproblem.Main"],
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=0)
        self.transcript = ""

    def read_until_prompt(self):
        """Reads until the game waits for input. Returns False if the game ended instead."""
        while True:
            ch = self.proc.stdout.read(1)
            if not ch:
                return False
            self.transcript += ch.decode()
            if self.transcript.endswith(PROMPT):
                return True

    def send(self, answer):
        self.proc.stdin.write((answer + "\n").encode())
        self.proc.stdin.flush()

    def after_warning(self):
        """True if the game is asking again after an invalid answer, rather than asking a new question."""
        return self.transcript.endswith(WARNING + "\n" + PROMPT)

    def current_question(self):
        """The latest question asked. After a warning, the question stays the same."""
        positions = {
            "doors": self.transcript.rfind("How many doors"),
            "door": self.transcript.rfind("Which door"),
            "switch": self.transcript.rfind("stay with door"),
            "again": self.transcript.rfind("play again"),
        }
        return max(positions, key=positions.get)

    def since(self, text):
        """The transcript from the latest occurrence of text."""
        return self.transcript[self.transcript.rfind(text):]


def play_session(classes, doors, rounds):
    """Plays one session. Returns (problems found, the summary box as printed)."""
    game = Game(classes)
    problems = []
    invalid_sent = set()  # questions that already got their one invalid answer
    round_no = wins = stays = switches = 0
    chosen = revealed = final = None

    while game.read_until_prompt():
        question = game.current_question()
        give_invalid = question not in invalid_sent and round_no <= 1

        if question == "doors":
            if give_invalid:
                invalid_sent.add(question)
                game.send("2")  # too few doors
            else:
                game.send(str(doors))

        elif question == "door":
            if not game.after_warning():  # the question itself, not a repeat after a warning: a new round
                round_no += 1
                give_invalid = question not in invalid_sent and round_no == 1
            if give_invalid:
                invalid_sent.add(question)
                game.send(str(doors + 1))  # a door that does not exist
            else:
                chosen = random.randint(1, doors)
                game.send(str(chosen))

        elif question == "switch":
            match = re.search(r"\(The host opens door (\d+) to reveal a GOAT!\)", game.since("Which door"))
            revealed = int(match.group(1))
            if revealed == chosen:
                problems.append(f"round {round_no}: the host opened the player's door {chosen}")
            if give_invalid:
                invalid_sent.add(question)
                game.send("n" if doors == 3 else str(revealed))  # wrong letter, or the opened door
            elif round_no % 2 == 1:
                stays += 1
                final = chosen
                game.send("")
            else:
                switches += 1
                if doors == 3:
                    final = 6 - chosen - revealed  # the only other closed door (1 + 2 + 3 = 6)
                    game.send("y")
                else:
                    final = random.choice([d for d in range(1, doors + 1) if d not in (chosen, revealed)])
                    game.send(str(final))

        elif question == "again":
            if not game.after_warning():  # check and count each round's result once, not again after a warning
                check_result(game.since("stay with door"), round_no, final, revealed, problems)
                if "Congratulations!" in game.since("stay with door"):
                    wins += 1
            if give_invalid:
                invalid_sent.add(question)
                game.send("maybe")
            else:
                game.send("" if round_no < rounds else "exit")

    game.proc.wait()
    check_summary(game.transcript, doors, rounds, wins, stays, switches, problems)
    if game.proc.returncode != 0:
        problems.append(f"the game exited with code {game.proc.returncode}")
    return problems, game.since("+" + "-" * 53 + "+").rstrip()


def check_result(text, round_no, final, revealed, problems):
    """Checks one round's result message against what the player typed."""
    win = re.search(r"Congratulations! You (stayed with|switched to) door (\d+) and won the CAR!", text)
    lose = re.search(r"Oops, you (stayed with|switched to) door (\d+) and got a GOAT\. "
                     r"The car was behind door (\d+)\.", text)
    if not win and not lose:
        problems.append(f"round {round_no}: no result message")
        return
    action, said_final = (win or lose).group(1), int((win or lose).group(2))
    car = said_final if win else int(lose.group(3))
    expected_action = "stayed with" if round_no % 2 == 1 else "switched to"
    if action != expected_action:
        problems.append(f"round {round_no}: the result says '{action}', expected '{expected_action}'")
    if said_final != final:
        problems.append(f"round {round_no}: the result says final door {said_final}, expected {final}")
    if lose and car == said_final:
        problems.append(f"round {round_no}: a loss, but the car is behind the final door")
    if car == revealed:
        problems.append(f"round {round_no}: the host opened the car door {car}")


def check_summary(transcript, doors, rounds, wins, stays, switches, problems):
    """Checks the warnings and the summary box at the end of a session."""
    warnings = transcript.count(WARNING)
    if warnings != 4:
        problems.append(f"saw {warnings} invalid-input warnings, expected 4")

    match = re.search(r"\| Doors: (\d+) +\|", transcript)
    if not match or int(match.group(1)) != doors:
        problems.append(f"the summary does not show 'Doors: {doors}'")

    def row(label):
        found = re.search(r"\| " + re.escape(label) + r" +\| +(\d+) \| +(\d+) \| +\S+ \|", transcript)
        return (int(found.group(1)), int(found.group(2))) if found else None

    total, stayed, switched = row("Total"), row("When you STAYED"), row("When you SWITCHED")
    if total != (rounds, wins):
        problems.append(f"Total row (played, won) is {total}, expected {(rounds, wins)}")
    if not stayed or not switched or (stayed[0], switched[0]) != (stays, switches):
        problems.append(f"STAYED/SWITCHED rows are {stayed}/{switched}, expected played {stays}/{switches}")
    elif stayed[1] + switched[1] != wins:
        problems.append("the STAYED and SWITCHED wins do not add up to the Total")

    summary = transcript[transcript.find("Thanks for playing!"):]
    widths = {len(line) for line in summary.splitlines() if line.startswith(("+", "|"))}
    if len(widths) > 1:
        problems.append(f"the summary box lines have different widths: {sorted(widths)}")


def main():
    if len(sys.argv) == 3:
        sessions = [(int(sys.argv[1]), int(sys.argv[2]))]
    elif len(sys.argv) == 1:
        sessions = STANDARD_SESSIONS
    else:
        sys.exit(__doc__)

    classes = compile_game()
    failed = False
    try:
        for doors, rounds in sessions:
            problems, summary = play_session(classes, doors, rounds)
            print(f"doors={doors} rounds={rounds}: {'PROBLEMS' if problems else 'OK'}")
            for problem in problems:
                print("  - " + problem)
            print(summary + "\n")
            failed = failed or bool(problems)
    finally:
        shutil.rmtree(classes, ignore_errors=True)  # also when a session fails with an error
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
