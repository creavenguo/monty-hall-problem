package com.creaven.montyhallproblem;

// Entry point: runs auto mode if the first argument is "auto", otherwise manual mode.
public class Main {

  public static void main(String[] args) {
    if (args.length > 0 && args[0].equals("auto")) {
      System.out.println("Auto mode (not implemented yet)");
    } else {
      new Host().run();
    }
  }
}
