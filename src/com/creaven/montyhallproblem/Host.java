package com.creaven.montyhallproblem;

import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;

/**
 * Manual mode: presents the Monty Hall game to a person in the terminal and plays rounds until they type exit
 * or the input ends (for example, Ctrl+D).
 */
public class Host {

  // ANSI style codes, used by highlight() and bold().
  // Styles are only shown in a real terminal, and never if NO_COLOR is set.
  private static final String BOLD = "\u001B[1m"; // bold in the terminal's default colour
  private static final String TITLE = "\u001B[1;36m"; // bold cyan, for the welcome and summary titles
  private static final String NARRATION = "\u001B[2;3m"; // dim italic, for narration such as the host opening a door
  private static final String WIN = "\u001B[32m"; // green, for the win message and the summary's win numbers
  private static final String LOSE = "\u001B[93m"; // bright yellow, for the lose message
  private static final String WARNING = "\u001B[2;3;91m"; // dim bright red italic, for warnings
  private static final String RESET = "\u001B[0m";
  private static final String BOLD_OFF = "\u001B[22m"; // ends bold only, keeping the current colour

  // ANSI cursor codes, used to rewrite a line the player has typed on. Only used in a real terminal.
  private static final String LINE_UP = "\u001B[1A"; // moves the cursor up one line
  private static final String CLEAR_LINE = "\r\u001B[2K"; // moves the cursor to the start of the line and clears it
  private static final boolean IS_TERMINAL = System.console() != null && System.console().isTerminal();
  private static final boolean COLOR_ENABLED = IS_TERMINAL && System.getenv("NO_COLOR") == null;

  private static final String YOU = "You:  "; // starts every line the player types on

  private final Scanner scanner = new Scanner(System.in);

  private int numDoors;       // chosen once by the player, used for every round
  private MontyHallGame game; // the game being played in the current round; replaced at the start of each round

  /**
   * Shows the welcome screen, asks for the number of doors, then plays rounds until the player types exit
   * or the input ends (for example, Ctrl+D).
   */
  public void run() {
    printWelcome();
    try {
      numDoors = askForNumDoors();
      play();
    } catch (InputEndedException e) {
      System.out.println(); // input ended before the first round: move to a new line, then show the empty summary
      printSummary(List.of());
    }
  }

  private void printWelcome() {
    System.out.println("""

        +======================================================+
        |                                                      |
        |                %s                |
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
        """.formatted(highlight("THE  MONTY  HALL  GAME", TITLE)));
  }

  private int askForNumDoors() {
    System.out.printf("Host: %s would you like to play with (at least %d)?%n",
        bold("How many doors"), MontyHallGame.MIN_DOORS);
    while (true) {
      try {
        int doors = Integer.parseInt(readLine().trim());
        if (doors >= MontyHallGame.MIN_DOORS) {
          return doors;
        }
      } catch (NumberFormatException e) {
        // not a number: falls through to the message below
      }
      // Too few doors or not a number: the prompt already explains the rules.
      printInvalidInput();
    }
  }

  // Plays rounds until the player types exit or the input ends, then prints the summary of finished games.
  private void play() {
    List<MontyHallGame> games = new ArrayList<>(); // every finished game, for the summary
    try {
      for (int round = 1; ; round++) {
        System.out.println();
        printBox(String.format("Playing (Round %d)", round));
        game = new MontyHallGame(numDoors); // a new game for every round
        game.chooseDoor(askForDoor());
        revealOneGoatDoor();
        game.chooseFinalDoor(askStayOrSwitch());
        announceResult();
        games.add(game);
        if (!askToPlayAgain()) {
          break;
        }
      }
    } catch (InputEndedException e) {
      System.out.println(); // input ended mid-question: move to a new line; an unfinished round is not counted
    }
    printSummary(games);
  }

  // Asks for a door from 1 to numDoors and returns it as 0..numDoors-1 (the game's numbering).
  private int askForDoor() {
    System.out.printf("Host: %s do you choose (1-%d)?%n", bold("Which door"), numDoors);
    while (true) {
      String input = readLine();
      try {
        int door = Integer.parseInt(input.trim()) - 1;
        if (game.canChoose(door)) {
          return door;
        }
      } catch (NumberFormatException e) {
        // not a number: falls through to the message below
      }
      // Out of range or not a number: the prompt already explains the rules.
      printInvalidInput();
    }
  }

  // The host opens one goat door (never the player's door, never the car door) and announces it.
  private void revealOneGoatDoor() {
    int revealedDoor = game.revealOneGoatDoor();
    String narration = String.format("(The host opens door %s to reveal a %s!)",
        boldDoor(revealedDoor), bold("GOAT"));
    System.out.println(highlight(narration, NARRATION));
  }

  // Asks whether the player stays with their door or switches. Returns the player's final door.
  // With 3 doors, the player types y to switch to the only other closed door.
  // With more doors, the player types the number of the closed door to switch to.
  // In both cases, Enter means stay.
  private int askStayOrSwitch() {
    int chosenDoor = game.getChosenDoor();
    boolean threeDoors = numDoors == 3;
    String question = threeDoors
        ? String.format("Host: Would you like to stay with door %d, or switch to door %d?",
            chosenDoor + 1, game.getOtherClosedDoor() + 1)
        : String.format("Host: Would you like to stay with door %d, or switch to another door "
            + "(1-%d, excluding %d and %d)?", chosenDoor + 1, numDoors, chosenDoor + 1, game.getRevealedDoor() + 1);
    String howToAnswer = String.format("(Type %s to SWITCH, press %s to STAY.)",
        bold(threeDoors ? "y" : "the door number"), bold("Enter"));
    System.out.println(question);
    System.out.println(highlight(howToAnswer, NARRATION));
    while (true) {
      String input = readLine();
      if (input.isEmpty()) {
        echoAnswer(input, "(STAY)");
        return chosenDoor; // Enter: stay
      }
      if (threeDoors) {
        if (input.trim().equalsIgnoreCase("y")) {
          echoAnswer(input, "(SWITCH)");
          return game.getOtherClosedDoor();
        }
      } else {
        try {
          int door = Integer.parseInt(input.trim()) - 1;
          if (game.canSwitchTo(door)) {
            echoAnswer(input, "(SWITCH)");
            return door;
          }
        } catch (NumberFormatException e) {
          // not a number: falls through to the message below
        }
      }
      // Anything else: the prompt already explains the rules.
      printInvalidInput();
    }
  }

  // Tells the player whether they stayed or switched, and whether they won the car or got a goat.
  private void announceResult() {
    String action = game.hasSwitched() ? "switched to" : "stayed with";
    if (game.isWinning()) {
      String message = String.format("Congratulations! You %s door %s and won the %s!",
          action, boldDoor(game.getFinalDoor()), bold("CAR"));
      printBox(message, WIN);
    } else {
      String message = String.format("Oops, you %s door %s and got a %s. The car was behind door %s.",
          action, boldDoor(game.getFinalDoor()), bold("GOAT"), boldDoor(game.getCarDoor()));
      printBox(message, LOSE);
    }
  }

  // Prints the message inside a box, in the terminal's default colour.
  private static void printBox(String message) {
    printBox(message, "");
  }

  // Prints the message inside a box, with the message and the border in the given colour.
  private static void printBox(String message, String color) {
    int width = message.replaceAll("\u001B\\[[0-9;]*m", "").length(); // visible length, without colour codes
    String border = "+" + "-".repeat(width + 4) + "+";
    System.out.println(highlight(border, color));
    System.out.println(highlight("|  " + message + "  |", color));
    System.out.println(highlight(border, color));
  }

  // Prints a goodbye title, then how many games were played and won, and the winning rate,
  // in total and for each strategy (stay or switch).
  private void printSummary(List<MontyHallGame> games) {
    List<MontyHallGame> stayed = games.stream().filter(g -> !g.hasSwitched()).toList();
    List<MontyHallGame> switched = games.stream().filter(MontyHallGame::hasSwitched).toList();
    String border = "+" + "-".repeat(20) + "+" + "-".repeat(8) + "+" + "-".repeat(8) + "+" + "-".repeat(14) + "+";
    int innerWidth = border.length() - 2;
    String title = "Thanks for playing!";
    int leftPadding = (innerWidth - title.length()) / 2;
    int rightPadding = innerWidth - title.length() - leftPadding;
    System.out.println();
    System.out.println("+" + "-".repeat(innerWidth) + "+");
    System.out.println("|" + " ".repeat(leftPadding) + highlight(title, TITLE) + " ".repeat(rightPadding) + "|");
    System.out.println(border);
    String doors = numDoors > 0 ? "Doors: " + numDoors : ""; // empty if input ended before doors were chosen
    System.out.printf("| %-18s | %6s | %6s | %12s |%n", doors, "Played", "Won", "Winning Rate");
    System.out.println(border);
    printSummaryRow("Total", games);
    printSummaryRow("When you STAYED", stayed);
    printSummaryRow("When you SWITCHED", switched);
    System.out.println(border);
    System.out.println();
  }

  // Prints one row of the summary table. Shows "-" as the winning rate when no games were played.
  private void printSummaryRow(String label, List<MontyHallGame> games) {
    long wins = games.stream().filter(MontyHallGame::isWinning).count();
    String rate = games.isEmpty() ? "-" : String.format("%.2f%%", 100.0 * wins / games.size());
    // Pad first, then colour, so the colour codes do not upset the column widths.
    String wonText = String.format("%6d", wins);
    String rateText = String.format("%12s", rate);
    if (wins > 0) {
      wonText = highlight(wonText, WIN);
      rateText = highlight(rateText, WIN);
    }
    System.out.printf("| %-18s | %6d | %s | %s |%n", label, games.size(), wonText, rateText);
  }

  // Returns true if the player presses Enter to play another round, false if they type "exit" (any case).
  private boolean askToPlayAgain() {
    System.out.println(highlight(String.format("(Press %s to play again, or type %s to stop playing.)",
        bold("Enter"), bold("exit")), NARRATION));
    while (true) {
      String input = readLine();
      if (input.isEmpty()) {
        echoAnswer(input, "(play again)");
        return true;
      }
      if (input.trim().equalsIgnoreCase("exit")) {
        return false;
      }
      printInvalidInput();
    }
  }

  // Tells the player their answer was not accepted. The question stays on screen above, so it is not repeated.
  private static void printInvalidInput() {
    System.out.println(highlight("(Invalid input. Please try again.)", WARNING));
  }

  // Returns text in the given colour, or unchanged if colour is not enabled.
  // After each bold part made by bold(), the colour is switched on again, because ending bold also ends dim.
  private static String highlight(String text, String color) {
    return COLOR_ENABLED ? color + text.replace(BOLD_OFF, BOLD_OFF + color) + RESET : text;
  }

  // Returns text in bold, or unchanged if colour is not enabled.
  // Unlike highlight(), it ends only the bold, so it can be used inside a highlight() and keep its colour.
  private static String bold(String text) {
    return COLOR_ENABLED ? BOLD + text + BOLD_OFF : text;
  }

  // Returns the door as the player sees it (1-based, from the game's 0-based number), in bold.
  private static String boldDoor(int door) {
    return bold(String.valueOf(door + 1));
  }

  // Rewrites the player's last line with a note after their answer, for example "You:  y (SWITCH)".
  // Only in a real terminal, which can move the cursor back up; otherwise the line is left as typed.
  private static void echoAnswer(String input, String note) {
    if (!IS_TERMINAL) {
      return;
    }
    String answer = input.isBlank() ? note : input.trim() + " " + note;
    System.out.println(LINE_UP + CLEAR_LINE + YOU + answer);
  }

  // Shows "You: " and reads the next line the player types.
  // Throws InputEndedException if there is no more input (for example, the player pressed Ctrl+D).
  private String readLine() {
    System.out.print(YOU);
    if (!scanner.hasNextLine()) {
      if (IS_TERMINAL) {
        System.out.print(CLEAR_LINE + YOU + "(exit)"); // replace the ^D the terminal shows
      }
      throw new InputEndedException();
    }
    return scanner.nextLine();
  }

  // ---- Exceptions ----

  // Signals that the player's input has ended, so the game should stop as if they had typed exit.
  private static final class InputEndedException extends RuntimeException {
    private static final long serialVersionUID = 1L;
  }
}
