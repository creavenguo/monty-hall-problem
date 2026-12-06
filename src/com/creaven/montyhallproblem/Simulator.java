package com.creaven.montyhallproblem;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Objects;
import java.util.Random;

/**
 * Auto mode: plays Monty Hall games automatically, with no person involved.
 */
public class Simulator {

  /**
   * The highest door count auto mode plays, to keep a run within a safe and reasonable size.
   * Also the default when none is given.
   */
  public static final int MAX_DOORS = 100;

  /** The most rounds auto mode plays for each door count and strategy, for the same reason. Also the default. */
  public static final int MAX_ROUNDS = 1000;

  /** The date and time in the CSV file's name, for example 20261206-153012. */
  private static final DateTimeFormatter FILE_TIME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");

  private static final Random random = new Random();

  private final int maxDoors; // plays every door count from MontyHallGame.MIN_DOORS to maxDoors
  private final int rounds;   // rounds for each door count and strategy
  private final String output; // the CSV file to write, named with the date and time this simulator was created

  /**
   * Creates a simulator that plays every door count from {@link MontyHallGame#MIN_DOORS} to {@code maxDoors},
   * {@code rounds} rounds each for STAY and SWITCH. Either can be null to use its maximum.
   * The results go to a new CSV file in the current folder, named with the date and time the simulator is
   * created, for example monty-hall-statistics-20261206-153012.csv.
   *
   * @throws IllegalArgumentException if {@code maxDoors} is not from {@link MontyHallGame#MIN_DOORS} to
   *     {@link #MAX_DOORS}, or {@code rounds} is not from 1 to {@link #MAX_ROUNDS}
   */
  public Simulator(Integer maxDoors, Integer rounds) {
    this.maxDoors = Objects.requireNonNullElse(maxDoors, MAX_DOORS);
    this.rounds = Objects.requireNonNullElse(rounds, MAX_ROUNDS);
    this.output = "monty-hall-statistics-" + LocalDateTime.now().format(FILE_TIME) + ".csv";
    if (this.maxDoors < MontyHallGame.MIN_DOORS || this.maxDoors > MAX_DOORS) {
      throw new IllegalArgumentException(String.format("max doors must be from %d to %d, but was %d",
          MontyHallGame.MIN_DOORS, MAX_DOORS, this.maxDoors));
    }
    if (this.rounds < 1 || this.rounds > MAX_ROUNDS) {
      throw new IllegalArgumentException(
          String.format("rounds must be from 1 to %d, but was %d", MAX_ROUNDS, this.rounds));
    }
  }

  /** Runs auto mode and writes the results to the CSV file. For now it only shows its settings. */
  public void run() {
    System.out.printf("Auto mode: doors %d to %d, %d rounds each for STAY and SWITCH, output %s (not implemented yet)%n",
        MontyHallGame.MIN_DOORS, maxDoors, rounds, output);
  }

  /**
   * Plays one game with the given number of doors and returns true if it wins the car.
   * The first door is picked at random. If {@code switchDoor} is true, the final door is another closed door
   * picked at random; otherwise the first door is kept.
   */
  static boolean playOneGame(int numDoors, boolean switchDoor) {
    MontyHallGame game = new MontyHallGame(numDoors);
    game.chooseDoor(random.nextInt(numDoors));
    game.revealOneGoatDoor();
    int finalDoor = game.getChosenDoor();
    if (switchDoor) {
      // Try random doors until one is still closed and not the chosen door: at most a few tries on average.
      do {
        finalDoor = random.nextInt(numDoors);
      } while (!game.canSwitchTo(finalDoor));
    }
    game.chooseFinalDoor(finalDoor);
    return game.isWinning();
  }
}
