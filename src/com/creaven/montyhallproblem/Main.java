package com.creaven.montyhallproblem;

import java.io.IOException;
import java.util.List;

/**
 * Entry point. With no arguments, runs manual mode. With "auto" and its options, runs auto mode.
 * Run with --help to see the options.
 */
public class Main {

  private static final String USAGE = """
      Usage:
        java -cp out com.creaven.montyhallproblem.Main                 play manual mode
        java -cp out com.creaven.montyhallproblem.Main auto [options]  run auto mode

      Auto mode options:
        --max-doors=N   play with every door count from %d to N (at most %d, also the default)
        --rounds=N      rounds for each door count and strategy (1 to %d, also the default)
        -h, --help      show this help

      An option's value can also follow after a space, for example: --rounds 500
      """.formatted(MontyHallGame.MIN_DOORS, Simulator.MAX_DOORS, Simulator.MAX_ROUNDS);

  public static void main(String[] args) throws IOException {
    List<String> arguments = List.of(args);
    if (arguments.contains("-h") || arguments.contains("--help")) {
      System.out.print(USAGE);
      return;
    }
    if (arguments.isEmpty()) {
      new Host().run();
      return;
    }
    // A wrong argument throws IllegalArgumentException, which stops the program and shows what is wrong.
    if (!arguments.getFirst().equals("auto")) {
      throw new IllegalArgumentException("unknown command: " + arguments.getFirst());
    }
    Simulator simulator = parseAutoOptions(arguments.subList(1, arguments.size()));
    simulator.run();
  }

  /**
   * Reads the auto mode options, each written as --name=value or --name value, and returns a Simulator
   * with them. Options that are not given are passed as null, so Simulator uses its defaults; an option given
   * twice keeps its last value.
   *
   * @throws IllegalArgumentException if an option is unknown, has no value, or has a value that is not allowed
   */
  private static Simulator parseAutoOptions(List<String> options) {
    Integer maxDoors = null;
    Integer rounds = null;
    for (int i = 0; i < options.size(); i++) {
      String option = options.get(i);
      String name = option;
      String value;
      int equalsSign = option.indexOf('=');
      if (equalsSign >= 0) {
        name = option.substring(0, equalsSign);
        value = option.substring(equalsSign + 1);
      } else if (i + 1 < options.size() && !options.get(i + 1).startsWith("--")) {
        value = options.get(++i); // the value follows after a space
      } else {
        value = null; // no value given: reported below, once the name is known to be an option
      }
      if (!List.of("--max-doors", "--rounds").contains(name)) {
        throw new IllegalArgumentException("unknown option: " + option);
      }
      if (value == null || value.isBlank()) {
        throw new IllegalArgumentException("missing value for " + name);
      }
      switch (name) {
        case "--max-doors" -> maxDoors = parseNumber(name, value);
        case "--rounds" -> rounds = parseNumber(name, value);
      }
    }
    return new Simulator(maxDoors, rounds); // checks that the numbers are within its limits
  }

  /**
   * Returns the option's value as a whole number. Whether it is within the limits is checked by Simulator.
   *
   * @throws IllegalArgumentException if the value is not a whole number
   */
  private static int parseNumber(String name, String value) {
    try {
      return Integer.parseInt(value.trim());
    } catch (NumberFormatException e) {
      throw new IllegalArgumentException(String.format("%s must be a whole number, but was: %s", name, value));
    }
  }
}
