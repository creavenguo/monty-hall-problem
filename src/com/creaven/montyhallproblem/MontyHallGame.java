package com.creaven.montyhallproblem;

import java.util.Random;

/**
 * The rules of the Monty Hall game with any number of doors (at least {@link #MIN_DOORS}).
 *
 * <p>Doors are numbered {@code 0 .. numDoors-1}. One door hides a car; every other door hides a goat.
 * A game is played one step at a time, by calling the public steps in this order:
 * <ol>
 *   <li>Creating the game places the car behind a random door, kept hidden inside the game.</li>
 *   <li>{@link #chooseDoor(int)}: the player picks a door.</li>
 *   <li>{@link #revealOneGoatDoor()}: the host opens <b>exactly one</b> door that is neither the
 *       player's door nor the car door, so it always shows a goat. This holds for any number of doors:
 *       with more than 3 doors, several doors stay closed besides the player's.</li>
 *   <li>{@link #chooseFinalDoor(int)}: the player either keeps their door or switches to another door
 *       that is still closed.</li>
 *   <li>{@link #isWinning()}: the player wins if their final door hides the car.</li>
 * </ol>
 * Calling a step out of order, or reading a door before it has been decided, throws
 * {@link IllegalStateException}. In particular, the car door can only be read once the game is over.
 * Passing a door that the rules do not allow throws {@link IllegalArgumentException}.
 *
 * <p>Games are independent: no state is kept between them.
 */
public final class MontyHallGame {

  /** The smallest number of doors a game can have: the player's door, a goat door to reveal, and a door to switch to. */
  public static final int MIN_DOORS = 3;

  /** Marks a door that has not been decided yet in the current game. */
  private static final int NO_DOOR = -1;

  private static final Random random = new Random(); // shared by all games

  private final int numDoors;

  // State of this game. The constructor places the car; the other doors are set by the steps.
  private int carDoor;
  private int chosenDoor;
  private int revealedDoor;
  private int finalDoor;

  /**
   * Creates a game with the given number of doors.
   *
   * @param numDoors the number of doors in this game
   * @throws IllegalArgumentException if {@code numDoors} is less than {@link #MIN_DOORS}
   */
  public MontyHallGame(int numDoors) {
    if (numDoors < MIN_DOORS) {
      throw new IllegalArgumentException(
          String.format("numDoors must be at least %d, but was %d", MIN_DOORS, numDoors));
    }
    this.numDoors = numDoors;
    this.carDoor = random.nextInt(numDoors);
    this.chosenDoor = NO_DOOR;
    this.revealedDoor = NO_DOOR;
    this.finalDoor = NO_DOOR;
  }

  // ---- Game steps: the game's own rules, called in order to play a game ----

  /** Returns true if the player may choose {@code door}: any door that exists in this game. */
  public boolean canChoose(int door) {
    return door >= 0 && door < numDoors;
  }

  /**
   * The player picks a door.
   *
   * @throws IllegalArgumentException if the door does not exist (see {@link #canChoose(int)})
   * @throws IllegalStateException if the player has already chosen a door
   */
  public void chooseDoor(int door) {
    requireState(chosenDoor == NO_DOOR, "The player has already chosen a door");
    if (!canChoose(door)) {
      throw new IllegalArgumentException(String.format("Door %d does not exist in a %d-door game", door, numDoors));
    }
    chosenDoor = door;
  }

  /**
   * Returns the one door the host opens: neither the player's door nor the car door, so it always shows a goat.
   * If the player's door hides the car, the host picks among all the other doors at random.
   * The game remembers the revealed door.
   */
  public int revealOneGoatDoor() {
    requireState(chosenDoor != NO_DOOR, "The player has not chosen a door yet");
    requireState(revealedDoor == NO_DOOR, "The host has already revealed a door");
    revealedDoor = randomDoorExcluding(chosenDoor, carDoor);
    return revealedDoor;
  }

  /**
   * Returns true if the player may switch to {@code door}: a valid door that is still closed,
   * so neither the player's chosen door nor the revealed door.
   */
  public boolean canSwitchTo(int door) {
    requireRevealed();
    return canChoose(door) && door != chosenDoor && door != revealedDoor;
  }

  /**
   * In a 3-door game, returns the only closed door the player can switch to.
   *
   * @throws IllegalStateException if the game does not have exactly 3 doors
   */
  public int getOtherClosedDoor() {
    if (numDoors != 3) {
      throw new IllegalStateException("Only a 3-door game has exactly one other closed door");
    }
    requireRevealed();
    return 3 - chosenDoor - revealedDoor; // doors are 0, 1, 2 and they add up to 3
  }

  /**
   * The player decides on their final door: their chosen door to stay, or another closed door to switch.
   *
   * @throws IllegalArgumentException if the door is neither the chosen door nor allowed by {@link #canSwitchTo(int)}
   * @throws IllegalStateException if no goat door has been revealed yet, or a final door was already chosen
   */
  public void chooseFinalDoor(int door) {
    requireRevealed();
    requireState(finalDoor == NO_DOOR, "The player has already chosen a final door");
    if (door != chosenDoor && !canSwitchTo(door)) {
      throw new IllegalArgumentException(
          String.format("Door %d is neither the chosen door nor a closed door to switch to", door));
    }
    finalDoor = door;
  }

  // ---- Results: available once the game is over ----

  /** Returns true if the player's final door hides the car. */
  public boolean isWinning() {
    requireGameOver();
    return finalDoor == carDoor;
  }

  /** Returns true if the player's final door is different from the door they picked first. */
  public boolean hasSwitched() {
    requireGameOver();
    return finalDoor != chosenDoor;
  }

  /** Returns the door that hides the car, for announcing the result at the end of the game. */
  public int getCarDoor() {
    requireGameOver();
    return carDoor;
  }

  // ---- Getters ----

  /** Returns the number of doors in this game. */
  public int getNumDoors() {
    return numDoors;
  }

  /** Returns the door the player picked first. */
  public int getChosenDoor() {
    requireState(chosenDoor != NO_DOOR, "The player has not chosen a door yet");
    return chosenDoor;
  }

  /** Returns the door the host revealed. */
  public int getRevealedDoor() {
    requireRevealed();
    return revealedDoor;
  }

  /** Returns the player's final door. */
  public int getFinalDoor() {
    requireGameOver();
    return finalDoor;
  }

  // ---- Helpers ----

  /** Throws IllegalStateException with {@code message} if {@code condition} is false. */
  private static void requireState(boolean condition, String message) {
    if (!condition) {
      throw new IllegalStateException(message);
    }
  }

  /** Throws IllegalStateException unless the host has revealed a goat door. */
  private void requireRevealed() {
    requireState(revealedDoor != NO_DOOR, "The host has not revealed a goat door yet");
  }

  /** Throws IllegalStateException unless the game is over, i.e. the player has chosen a final door. */
  private void requireGameOver() {
    requireState(finalDoor != NO_DOOR, "The game is not over yet: the player has not chosen a final door");
  }

  /**
   * Returns a door picked uniformly at random from every door except {@code a} and {@code b}
   * ({@code a} and {@code b} may be the same door).
   *
   * <p>Runs in O(1): pick a position among the allowed doors, then shift it past each excluded door,
   * lowest first.
   */
  private int randomDoorExcluding(int a, int b) {
    int low = Math.min(a, b);
    int high = Math.max(a, b);
    if (low == high) {
      int door = random.nextInt(numDoors - 1);
      return door >= low ? door + 1 : door;
    }
    int door = random.nextInt(numDoors - 2);
    if (door >= low) {
      door++;
    }
    if (door >= high) {
      door++;
    }
    return door;
  }
}
