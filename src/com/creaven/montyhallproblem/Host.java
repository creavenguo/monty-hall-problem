package com.creaven.montyhallproblem;

import java.util.ArrayList;
import java.util.List;
import java.util.Scanner;

/**
 * Manual mode: presents the Monty Hall game to a person in the terminal and plays rounds until they type exit.
 */
public class Host {

  // ANSI colour codes, used by highlight(). Colour is only shown in a real terminal, and never if NO_COLOR is set.
  private static final String BOLD = "\u001B[1m"; // bold in the terminal's default colour
  private static final String RED = "\u001B[91m"; // bright red (not bold), for invalid input
  private static final String GREEN = "\u001B[32m"; // green (not bold), for the win message
  private static final String YELLOW = "\u001B[93m"; // bright yellow (not bold), for the lose message
  private static final String CYAN = "\u001B[1;36m";
  private static final String RESET = "\u001B[0m";
  private static final String BOLD_OFF = "\u001B[22m"; // ends bold only, keeping the current colour
  private static final boolean COLOR_ENABLED =
      System.console() != null && System.console().isTerminal() && System.getenv("NO_COLOR") == null;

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
      // Input ended before the first round: there is no summary, so say goodbye here instead.
      System.out.printf("%nThanks for playing!%n");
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
        """.formatted(highlight("THE  MONTY  HALL  GAME", CYAN)));
  }

  private int askForNumDoors() {
    while (true) {
      System.out.printf("%s would you like to play with (at least %d)? ",
          highlight("How many doors", BOLD), MontyHallGame.MIN_DOORS);
      try {
        int doors = Integer.parseInt(readLine().trim());
        if (doors >= MontyHallGame.MIN_DOORS) {
          return doors;
        }
      } catch (NumberFormatException e) {
        // not a number: falls through to the message below
      }
      // Too few doors or not a number: the prompt already explains the rules.
      System.out.println(highlight("Invalid input. Please try again.", RED));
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
    while (true) {
      System.out.printf("%s do you choose (1-%d)? ", highlight("Which door", BOLD), numDoors);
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
      System.out.println(highlight("Invalid input. Please try again.", RED));
    }
  }

  // The host opens one goat door (never the player's door, never the car door) and announces it.
  private void revealOneGoatDoor() {
    int revealedDoor = game.revealOneGoatDoor();
    System.out.printf("The host opens door %s to reveal a %s!%n",
        highlight(String.valueOf(revealedDoor + 1), BOLD), highlight("GOAT", BOLD));
  }

  // Asks whether the player stays with their door or switches. Returns the player's final door.
  // With 3 doors, the player types y to switch to the only other closed door.
  // With more doors, the player types the number of the closed door to switch to.
  // In both cases, Enter means stay.
  private int askStayOrSwitch() {
    int chosenDoor = game.getChosenDoor();
    boolean threeDoors = numDoors == 3;
    String prompt = threeDoors
        ? String.format("Would you like to STAY with door %d, or SWITCH to door %d? %s. ",
            chosenDoor + 1, game.getOtherClosedDoor() + 1, highlight("Type y to SWITCH, Enter to STAY", BOLD))
        : String.format("Would you like to STAY with door %d, or SWITCH to another door (1-%d, excluding %d and %d)? "
            + "%s. ", chosenDoor + 1, numDoors, chosenDoor + 1, game.getRevealedDoor() + 1,
            highlight("Type the door number to SWITCH, Enter to STAY", BOLD));
    while (true) {
      System.out.print(prompt);
      String input = readLine();
      if (input.isEmpty()) {
        return chosenDoor; // Enter: stay
      }
      if (threeDoors) {
        if (input.trim().equalsIgnoreCase("y")) {
          return game.getOtherClosedDoor();
        }
      } else {
        try {
          int door = Integer.parseInt(input.trim()) - 1;
          if (game.canSwitchTo(door)) {
            return door;
          }
        } catch (NumberFormatException e) {
          // not a number: falls through to the message below
        }
      }
      // Anything else: the prompt already explains the rules.
      System.out.println(highlight("Invalid input. Please try again.", RED));
    }
  }

  // Tells the player whether they stayed or switched, and whether they won the car or got a goat.
  private void announceResult() {
    String action = game.hasSwitched() ? "switched to" : "stayed with";
    if (game.isWinning()) {
      String message = String.format("Congratulations! You %s door %s and won the %s!",
          action, bold(String.valueOf(game.getFinalDoor() + 1)), bold("CAR"));
      printBox(message, GREEN);
    } else {
      String message = String.format("Oops, you %s door %s and got a %s. The car was behind door %s.",
          action, bold(String.valueOf(game.getFinalDoor() + 1)), bold("GOAT"),
          bold(String.valueOf(game.getCarDoor() + 1)));
      printBox(message, YELLOW);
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
    System.out.println("|" + " ".repeat(leftPadding) + highlight(title, CYAN) + " ".repeat(rightPadding) + "|");
    System.out.println(border);
    System.out.printf("| %-18s | %6s | %6s | %12s |%n", "", "Played", "Won", "Winning Rate");
    System.out.println(border);
    printSummaryRow("Total", games);
    printSummaryRow("When you STAYED", stayed);
    printSummaryRow("When you SWITCHED", switched);
    System.out.println(border);
  }

  // Prints one row of the summary table. Shows "-" as the winning rate when no games were played.
  private void printSummaryRow(String label, List<MontyHallGame> games) {
    long wins = games.stream().filter(MontyHallGame::isWinning).count();
    String rate = games.isEmpty() ? "-" : String.format("%.2f%%", 100.0 * wins / games.size());
    // Pad first, then colour, so the colour codes do not upset the column widths.
    String wonText = String.format("%6d", wins);
    String rateText = String.format("%12s", rate);
    if (wins > 0) {
      wonText = highlight(wonText, GREEN);
      rateText = highlight(rateText, GREEN);
    }
    System.out.printf("| %-18s | %6d | %s | %s |%n", label, games.size(), wonText, rateText);
  }

  // Returns true if the player presses Enter to play another round, false if they type "exit" (any case).
  private boolean askToPlayAgain() {
    while (true) {
      System.out.print("Press Enter to play again, or type exit to stop playing. ");
      String input = readLine();
      if (input.isEmpty()) {
        return true;
      }
      if (input.trim().equalsIgnoreCase("exit")) {
        return false;
      }
      System.out.println(highlight("Invalid input. Please try again.", RED));
    }
  }

  // Returns text in the given colour, or unchanged if colour is not enabled.
  private static String highlight(String text, String color) {
    return COLOR_ENABLED ? color + text + RESET : text;
  }

  // Returns text in bold, or unchanged if colour is not enabled.
  // Unlike highlight(), it ends only the bold, so it can be used inside a highlight() and keep its colour.
  private static String bold(String text) {
    return COLOR_ENABLED ? BOLD + text + BOLD_OFF : text;
  }

  // Reads the next line the player types.
  // Throws InputEndedException if there is no more input (for example, the player pressed Ctrl+D).
  private String readLine() {
    if (!scanner.hasNextLine()) {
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
