import java.util.Scanner;

public class Simulator {

  private static final Scanner scanner = new Scanner(System.in);

  public static void main(String[] args) {
    if (args.length > 0 && args[0].equals("auto")) {
      runAuto();
    } else {
      runManual();
    }
  }

  private static void runManual() {
    System.out.println("""

        +==============================================+
        |                                              |
        |            THE  MONTY  HALL  GAME            |
        |                                              |
        +==============================================+

        Behind one of the doors is a brand-new CAR.
        Behind every other door is a GOAT.

          1. Pick a door.
          2. The host, who knows where the car is, opens
             another door to reveal a goat.
          3. Decide: STAY with your door, or SWITCH to
             another closed door.

        If the car is behind your final door, you win it!
        """);
    int numDoors = askForNumDoors();
    play(numDoors);
    
  }

  private static int askForNumDoors() {
    while (true) {
      System.out.printf("How many doors would you like to play with (at least %d)? ", MontyHallGame.MIN_DOORS);
      try {
        int numDoors = Integer.parseInt(scanner.nextLine().trim());
        if (numDoors >= MontyHallGame.MIN_DOORS) {
          return numDoors;
        }
      } catch (NumberFormatException e) {
        // not a number: falls through to the message below
      }
      // Too few doors or not a number: the prompt already explains the rules.
      System.out.println("Invalid input. Please try again.");
    }
  }

  private static void play(int numDoors) {
    int round = 1;
    while (true) {
      System.out.printf("%n--- Playing (Round %d) ---%n", round);
      MontyHallGame game = new MontyHallGame(numDoors); // a new game for every round
      int carDoor = game.placeCar(); // kept secret until the end of the round
      int chosenDoor = askForDoor(game.getNumDoors());
      int revealedDoor = revealOneGoatDoor(game, chosenDoor, carDoor);
      int finalDoor = askStayOrSwitch(game, chosenDoor, revealedDoor);
      boolean won = game.isWinning(finalDoor, carDoor);
      announceResult(won, chosenDoor, finalDoor, carDoor);
      if (!askToPlayAgain()) {
        return;
      }

      round++;
    }
  }

  // Asks for a door from 1 to numDoors and returns it as 0..numDoors-1 (the game's numbering).
  private static int askForDoor(int numDoors) {
    while (true) {
      System.out.printf("Which door do you choose (1-%d)? ", numDoors);
      String input = scanner.nextLine();
      try {
        int door = Integer.parseInt(input.trim());
        if (door >= 1 && door <= numDoors) {
          return door - 1;
        }
      } catch (NumberFormatException e) {
        // not a number: falls through to the message below
      }
      // Out of range or not a number: the prompt already explains the rules.
      System.out.println("Invalid input. Please try again.");
    }
  }

  // The host opens one goat door (never the player's door, never the car door) and announces it.
  // Returns the opened door.
  private static int revealOneGoatDoor(MontyHallGame game, int chosenDoor, int carDoor) {
    int revealedDoor = game.revealOneGoatDoor(chosenDoor, carDoor);
    System.out.printf("The host opens door %d. It's a goat!%n", revealedDoor + 1);
    return revealedDoor;
  }

  // Asks whether the player stays with their door or switches. Returns the player's final door.
  // With 3 doors, the player types y to switch to the only other closed door.
  // With more doors, the player types the number of the closed door to switch to.
  // In both cases, Enter means stay.
  private static int askStayOrSwitch(MontyHallGame game, int chosenDoor, int revealedDoor) {
    int numDoors = game.getNumDoors();
    while (true) {
      if (numDoors == 3) {
        int otherDoor = 3 - chosenDoor - revealedDoor; // doors are 0, 1, 2 and they add up to 3
        System.out.printf("Would you like to STAY with door (%d), or SWITCH to the other door (%d)? "
            + "Type y to SWITCH, Enter to STAY. ", chosenDoor + 1, otherDoor + 1);
        String input = scanner.nextLine();
        if (input.isEmpty()) {
          return chosenDoor;
        }
        if (input.trim().equalsIgnoreCase("y")) {
          return otherDoor;
        }
      } else {
        System.out.printf("Would you like to STAY with door (%d), or SWITCH to another door (1-%d, excluding %d and %d)? "
            + "Type the door number to SWITCH, Enter to STAY. ", chosenDoor + 1, numDoors, chosenDoor + 1, revealedDoor + 1);
        String input = scanner.nextLine();
        if (input.isEmpty()) {
          return chosenDoor;
        }
        try {
          int door = Integer.parseInt(input.trim()) - 1;
          if (door >= 0 && door < numDoors && door != chosenDoor && door != revealedDoor) {
            return door;
          }
        } catch (NumberFormatException e) {
          // not a number: falls through to the message below
        }
      }
      // Anything else: the prompt already explains the rules.
      System.out.println("Invalid input. Please try again.");
    }
  }

  // Tells the player whether they stayed or switched, and whether they won the car or got a goat.
  private static void announceResult(boolean won, int chosenDoor, int finalDoor, int carDoor) {
    boolean switched = finalDoor != chosenDoor;
    String action = switched ? "switched to" : "stayed with";
    if (won) {
      System.out.printf("Congratulations! You %s door %d and WON the car!%n", action, finalDoor + 1);
    } else {
      System.out.printf("Oops, you %s door %d and got a GOAT. The car was behind door %d.%n",
          action, finalDoor + 1, carDoor + 1);
    }
  }

  // Returns true if the player presses Enter to play another round, false if they type "exit" (any case).
  private static boolean askToPlayAgain() {
    while (true) {
      System.out.print("Press Enter to play again, or type exit to stop playing. ");
      String input = scanner.nextLine();
      if (input.isEmpty()) {
        return true;
      }
      if (input.trim().equalsIgnoreCase("exit")) {
        return false;
      }
      System.out.println("Invalid input. Please try again.");
    }
  }

  private static void runAuto() {
    System.out.println("Auto mode (not implemented yet)");
  }
}
