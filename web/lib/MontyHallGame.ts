/**
 * The rules of the Monty Hall game with any number of doors (at least MIN_DOORS).
 * A TypeScript port of src/com/creaven/montyhallproblem/MontyHallGame.java: keep the two in step.
 *
 * Doors are numbered 0 .. numDoors-1. One door hides a car; every other door hides a goat.
 * A game is played one step at a time, by calling the public steps in this order:
 *   1. Creating the game places the car behind a random door, kept hidden inside the game.
 *   2. chooseDoor(): the player picks a door.
 *   3. revealOneGoatDoor(): the host opens exactly one door that is neither the player's door
 *      nor the car door, so it always shows a goat. This holds for any number of doors:
 *      with more than 3 doors, several doors stay closed besides the player's.
 *   4. chooseFinalDoor(): the player either keeps their door or switches to another door that is still closed.
 *   5. isWinning(): the player wins if their final door hides the car.
 * Calling a step out of order, or reading a door before it has been decided, throws an Error
 * (Java: IllegalStateException). In particular, the car door can only be read once the game is over.
 * Passing a door that the rules do not allow throws a RangeError (Java: IllegalArgumentException).
 *
 * Games are independent: no state is kept between them.
 */
export class MontyHallGame {
  /** The smallest number of doors: the player's door, a goat door to reveal, and a door to switch to. */
  static readonly MIN_DOORS = 3;

  /** Marks a door that has not been decided yet in the current game. */
  private static readonly NO_DOOR = -1;

  readonly numDoors: number;

  // State of this game. The constructor places the car; the other doors are set by the steps.
  private readonly carDoor: number;
  private chosenDoor = MontyHallGame.NO_DOOR;
  private revealedDoor = MontyHallGame.NO_DOOR;
  private finalDoor = MontyHallGame.NO_DOOR;

  /**
   * Creates a game with the given number of doors.
   * Throws a RangeError if numDoors is not a whole number of at least MIN_DOORS.
   */
  constructor(numDoors: number) {
    if (!Number.isInteger(numDoors) || numDoors < MontyHallGame.MIN_DOORS) {
      throw new RangeError(
        `numDoors must be a whole number of at least ${MontyHallGame.MIN_DOORS}, but was ${numDoors}`);
    }
    this.numDoors = numDoors;
    this.carDoor = randomInt(numDoors);
  }

  // ---- Game steps: the game's own rules, called in order to play a game ----

  /** Returns true if the player may choose door: any door that exists in this game. */
  canChoose(door: number): boolean {
    return Number.isInteger(door) && door >= 0 && door < this.numDoors;
  }

  /**
   * The player picks a door.
   * Throws a RangeError if the door does not exist (see canChoose), or an Error if a door was already chosen.
   */
  chooseDoor(door: number): void {
    requireState(this.chosenDoor === MontyHallGame.NO_DOOR, "The player has already chosen a door");
    if (!this.canChoose(door)) {
      throw new RangeError(`Door ${door} does not exist in a ${this.numDoors}-door game`);
    }
    this.chosenDoor = door;
  }

  /**
   * Returns the one door the host opens: neither the player's door nor the car door, so it always shows a goat.
   * If the player's door hides the car, the host picks among all the other doors at random.
   * The game remembers the revealed door.
   */
  revealOneGoatDoor(): number {
    requireState(this.chosenDoor !== MontyHallGame.NO_DOOR, "The player has not chosen a door yet");
    requireState(this.revealedDoor === MontyHallGame.NO_DOOR, "The host has already revealed a door");
    this.revealedDoor = this.randomDoorExcluding(this.chosenDoor, this.carDoor);
    return this.revealedDoor;
  }

  /**
   * Returns true if the player may switch to door: a valid door that is still closed,
   * so neither the player's chosen door nor the revealed door.
   */
  canSwitchTo(door: number): boolean {
    this.requireRevealed();
    return this.canChoose(door) && door !== this.chosenDoor && door !== this.revealedDoor;
  }

  /**
   * In a 3-door game, returns the only closed door the player can switch to.
   * Throws an Error if the game does not have exactly 3 doors.
   */
  getOtherClosedDoor(): number {
    if (this.numDoors !== 3) {
      throw new Error("Only a 3-door game has exactly one other closed door");
    }
    this.requireRevealed();
    return 3 - this.chosenDoor - this.revealedDoor; // doors are 0, 1, 2 and they add up to 3
  }

  /**
   * The player decides on their final door: their chosen door to stay, or another closed door to switch.
   * Throws a RangeError if the door is neither the chosen door nor allowed by canSwitchTo,
   * or an Error if no goat door has been revealed yet, or a final door was already chosen.
   */
  chooseFinalDoor(door: number): void {
    this.requireRevealed();
    requireState(this.finalDoor === MontyHallGame.NO_DOOR, "The player has already chosen a final door");
    if (door !== this.chosenDoor && !this.canSwitchTo(door)) {
      throw new RangeError(`Door ${door} is neither the chosen door nor a closed door to switch to`);
    }
    this.finalDoor = door;
  }

  // ---- Results: available once the game is over ----

  /** Returns true if the player's final door hides the car. */
  isWinning(): boolean {
    this.requireGameOver();
    return this.finalDoor === this.carDoor;
  }

  /** Returns true if the player's final door is different from the door they picked first. */
  hasSwitched(): boolean {
    this.requireGameOver();
    return this.finalDoor !== this.chosenDoor;
  }

  /** Returns the door that hides the car, for announcing the result at the end of the game. */
  getCarDoor(): number {
    this.requireGameOver();
    return this.carDoor;
  }

  // ---- Getters ----

  /** Returns the door the player picked first. */
  getChosenDoor(): number {
    requireState(this.chosenDoor !== MontyHallGame.NO_DOOR, "The player has not chosen a door yet");
    return this.chosenDoor;
  }

  /** Returns the door the host revealed. */
  getRevealedDoor(): number {
    this.requireRevealed();
    return this.revealedDoor;
  }

  /** Returns the player's final door. */
  getFinalDoor(): number {
    this.requireGameOver();
    return this.finalDoor;
  }

  // ---- Helpers ----

  /** Throws an Error unless the host has revealed a goat door. */
  private requireRevealed(): void {
    requireState(this.revealedDoor !== MontyHallGame.NO_DOOR, "The host has not revealed a goat door yet");
  }

  /** Throws an Error unless the game is over, i.e. the player has chosen a final door. */
  private requireGameOver(): void {
    requireState(this.finalDoor !== MontyHallGame.NO_DOOR,
      "The game is not over yet: the player has not chosen a final door");
  }

  /**
   * Returns a door picked uniformly at random from every door except a and b (a and b may be the same door).
   * Runs in O(1): pick a position among the allowed doors, then shift it past each excluded door, lowest first.
   */
  private randomDoorExcluding(a: number, b: number): number {
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    if (low === high) {
      const door = randomInt(this.numDoors - 1);
      return door >= low ? door + 1 : door;
    }
    let door = randomInt(this.numDoors - 2);
    if (door >= low) {
      door++;
    }
    if (door >= high) {
      door++;
    }
    return door;
  }
}

/** Throws an Error with message if condition is false (Java: IllegalStateException). */
function requireState(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

/** Returns a random whole number from 0 to bound-1 (Java: Random.nextInt(bound)). */
function randomInt(bound: number): number {
  return Math.floor(Math.random() * bound);
}
