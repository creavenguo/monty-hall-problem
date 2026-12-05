import java.util.Random;

/**
 * The rules of the Monty Hall game with any number of doors (at least 3).
 *
 * <p>Doors are numbered {@code 0 .. numDoors-1}. One door hides a car; every other door hides a goat.
 * A game is played one step at a time, by calling the public steps in this order:
 * <ol>
 *   <li>{@link #placeCar()}: the car is placed behind a random door.</li>
 *   <li>The player picks a door.</li>
 *   <li>{@link #revealOneGoatDoor(int, int)}: the host opens <b>exactly one</b> door that is neither the
 *       player's door nor the car door, so it always shows a goat. This holds for any number of doors:
 *       with more than 3 doors, several doors stay closed besides the player's.</li>
 *   <li>The player either keeps their door or switches to another door that is still closed.</li>
 *   <li>{@link #isWinning(int, int)}: the player wins if their final door hides the car.</li>
 * </ol>
 *
 * <p>Games are independent: no state is kept between them.
 */
public class MontyHallGame {

  /** What the player does after the host opens a goat door. */
  public enum Strategy {
    /** Keep the door picked first. */
    STAY,
    /** Give up the first door and pick, at random, another door that is still closed. */
    SWITCH
  }

  private final int numDoors;
  private final Random random = new Random();

  /**
   * Creates a game with the given number of doors.
   *
   * <p>At least 3 doors are needed: the player's door, a goat door for the host to open, and a door to switch to.
   *
   * @param numDoors the number of doors in each round
   * @throws IllegalParameterException if {@code numDoors} is less than 3
   */
  public MontyHallGame(int numDoors) {
    if (numDoors < 3) {
      throw new IllegalParameterException(String.format("numDoors must be at least 3, but was %d", numDoors));
    }
    this.numDoors = numDoors;
  }

  /** Returns the number of doors in this game. */
  public int getNumDoors() {
    return numDoors;
  }

  // ---- Game steps: the game's own rules. Public, so a game can also be played one step at a time ----

  /** Puts the car behind one random door and returns that door. */
  public int placeCar() {
    return random.nextInt(numDoors);
  }

  /**
   * Returns the one door the host opens: neither the player's door nor the car door, so it always shows a goat.
   * If the player's door hides the car, the host picks among all the other doors at random.
   */
  public int revealOneGoatDoor(int chosenDoor, int carDoor) {
    return randomDoorExcluding(chosenDoor, carDoor);
  }

  /** Returns true if the player's final door hides the car. */
  public boolean isWinning(int chosenDoor, int carDoor) {
    return chosenDoor == carDoor;
  }

  // ---- Player steps: random choices for the player (not used yet; kept for auto mode) ----

  /** Returns the door the player picks at random. */
  private int chooseRandomDoor() {
    return random.nextInt(numDoors);
  }

  /** Returns the new door after switching: a random door that is neither the player's door nor the opened door. */
  private int switchDoor(int chosenDoor, int revealedDoor) {
    return randomDoorExcluding(chosenDoor, revealedDoor);
  }

  // ---- Helpers ----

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
    if (door >= low) door++;
    if (door >= high) door++;
    return door;
  }

  // ---- Exceptions ----

  /**
   * Thrown when a game parameter (such as the number of doors) is outside the allowed range.
   * The simulator can catch this exception to tell the user what to fix and ask again.
   */
  public static class IllegalParameterException extends IllegalArgumentException {
    private static final long serialVersionUID = 1L;

    public IllegalParameterException(String message) {
      super(message);
    }
  }
}
