// Custom levels: written by the level editor (editor.html). Edit it there, not by hand.
// It holds one level, "My level": the one that was open in the editor when Save was pressed.
window.Circuit = window.Circuit || {};

(function (C) {
  C.MY_LEVEL = {
    "id": "mini-basics",
    "set": "3x3",
    "firstPuzzle": "a",
    "puzzle": {
      "name": "Mini World",
      "size": 5,
      "points": ["left", "top"],
      "blocked": [[0, 1], [0, 3], [1, 1], [1, 3]],
      "cells": [
        {
          "at": [2, 0],
          "piece": "straight-h"
        },
        {
          "at": [3, 1],
          "piece": "straight-h"
        },
        {
          "at": [0, 2],
          "piece": "straight-v"
        },
        {
          "at": [1, 2],
          "piece": "corner-right-bottom"
        },
        {
          "at": [4, 2],
          "id": "swap-3",
          "puzzle": {
            "name": "Swap Tower",
            "size": 3,
            "points": ["top", "bottom"],
            "types": {
              "top": "swap",
              "bottom": "swap"
            },
            "blocked": [],
            "cells": [
              {
                "at": [0, 1],
                "piece": "corner-right-bottom",
                "type": "swap"
              },
              {
                "at": [1, 2],
                "piece": "straight-v",
                "type": "swap"
              },
              {
                "at": [1, 1],
                "piece": "straight-h",
                "type": "swap"
              },
              {
                "at": [2, 1],
                "piece": "corner-left-top",
                "type": "swap"
              },
              {
                "at": [0, 0],
                "id": "so-1",
                "puzzle": {
                  "name": "Swap Row",
                  "size": 3,
                  "points": ["top", "bottom"],
                  "types": {
                    "top": "swap",
                    "bottom": "swap"
                  },
                  "blocked": [],
                  "cells": [
                    {
                      "at": [1, 2],
                      "piece": "straight-v",
                      "type": "swap"
                    },
                    {
                      "at": [1, 1],
                      "piece": "straight-h",
                      "type": "swap"
                    },
                    {
                      "at": [2, 1],
                      "piece": "corner-bottom-left",
                      "type": "swap"
                    },
                    {
                      "at": [0, 0],
                      "piece": "corner-top-right",
                      "type": "swap"
                    },
                    {
                      "at": [0, 1],
                      "id": "s1",
                      "puzzle": {
                        "name": "Swap Step",
                        "size": 3,
                        "points": ["top", "bottom"],
                        "types": {
                          "top": "swap",
                          "bottom": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 0],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [0, 2],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [1, 1],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [2, 0],
                            "piece": "corner-right-bottom",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "straight-v",
                            "type": "swap"
                          }
                        ]
                      }
                    },
                    {
                      "at": [2, 0],
                      "id": "s2",
                      "puzzle": {
                        "name": "Two Swaps",
                        "size": 3,
                        "points": ["top", "bottom"],
                        "types": {
                          "top": "swap",
                          "bottom": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 0],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [0, 0],
                            "piece": "corner-bottom-left",
                            "type": "swap"
                          },
                          {
                            "at": [1, 2],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [1, 1],
                            "piece": "corner-top-right",
                            "type": "swap"
                          }
                        ]
                      }
                    }
                  ]
                }
              },
              {
                "at": [2, 2],
                "id": "so-2",
                "puzzle": {
                  "name": "Swap Shop",
                  "size": 3,
                  "points": ["top", "bottom"],
                  "types": {
                    "top": "swap",
                    "bottom": "swap"
                  },
                  "blocked": [],
                  "cells": [
                    {
                      "at": [0, 1],
                      "piece": "corner-right-bottom",
                      "type": "swap"
                    },
                    {
                      "at": [1, 1],
                      "piece": "straight-h",
                      "type": "swap"
                    },
                    {
                      "at": [2, 1],
                      "piece": "corner-left-top",
                      "type": "swap"
                    },
                    {
                      "at": [0, 0],
                      "id": "s3",
                      "puzzle": {
                        "name": "Both Ways",
                        "size": 3,
                        "points": ["left", "right", "top", "bottom"],
                        "types": {
                          "left": "swap",
                          "right": "swap",
                          "top": "swap",
                          "bottom": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 0],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [1, 1],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [1, 2],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [2, 2],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [0, 0],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [2, 0],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "corner-right-bottom",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "corner-left-top",
                            "type": "swap"
                          }
                        ]
                      }
                    },
                    {
                      "at": [1, 0],
                      "id": "s4",
                      "puzzle": {
                        "name": "Round the Bend",
                        "size": 3,
                        "points": ["top", "bottom"],
                        "types": {
                          "top": "swap",
                          "bottom": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [0, 0],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [1, 0],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "corner-right-bottom",
                            "type": "swap"
                          },
                          {
                            "at": [2, 2],
                            "piece": "corner-bottom-left",
                            "type": "swap"
                          },
                          {
                            "at": [1, 2],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [1, 1],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-h",
                            "type": "swap"
                          }
                        ]
                      }
                    },
                    {
                      "at": [2, 2],
                      "id": "s5",
                      "puzzle": {
                        "name": "Spare Parts",
                        "size": 3,
                        "points": ["top", "bottom"],
                        "types": {
                          "top": "swap",
                          "bottom": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [2, 1],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [0, 0],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [1, 2],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [1, 1],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [1, 0],
                            "piece": "corner-top-right",
                            "type": "swap"
                          }
                        ]
                      }
                    }
                  ]
                }
              }
            ]
          }
        },
        {
          "at": [3, 3],
          "piece": "corner-top-right"
        },
        {
          "at": [2, 2],
          "id": "layer-3",
          "puzzle": {
            "name": "Mini Level 1",
            "size": 3,
            "points": ["left", "top"],
            "blocked": [[2, 2]],
            "cells": [
              {
                "at": [1, 0],
                "id": "mini-1",
                "puzzle": {
                  "name": "First Link",
                  "size": 3,
                  "points": ["left", "right"],
                  "blocked": [],
                  "cells": [
                    {
                      "at": [1, 0],
                      "id": "a",
                      "puzzle": {
                        "name": "First Light",
                        "size": 3,
                        "points": ["left", "bottom", "right"],
                        "blocked": [],
                        "cells": [
                          {
                            "at": [0, 2],
                            "piece": "straight-h"
                          },
                          {
                            "at": [0, 0],
                            "piece": "straight-h"
                          },
                          {
                            "at": [2, 2],
                            "piece": "straight-v"
                          },
                          {
                            "at": [2, 1],
                            "piece": "corner-bottom-left"
                          },
                          {
                            "at": [1, 1],
                            "piece": "straight-h"
                          }
                        ]
                      }
                    },
                    {
                      "at": [0, 1],
                      "id": "b",
                      "puzzle": {
                        "name": "Wrong Way Round",
                        "size": 3,
                        "points": ["top", "right", "bottom", "left"],
                        "blocked": [[2, 2]],
                        "cells": [
                          {
                            "at": [0, 2],
                            "piece": "straight-v"
                          },
                          {
                            "at": [2, 0],
                            "piece": "straight-h"
                          },
                          {
                            "at": [1, 2],
                            "piece": "straight-h"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-h"
                          },
                          {
                            "at": [2, 1],
                            "piece": "straight-v"
                          },
                          {
                            "at": [1, 1],
                            "piece": "straight-v"
                          }
                        ]
                      }
                    },
                    {
                      "at": [2, 2],
                      "id": "c",
                      "puzzle": {
                        "name": "Step Up",
                        "size": 3,
                        "points": ["top", "left", "right"],
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 1],
                            "piece": "straight-h"
                          },
                          {
                            "at": [2, 1],
                            "piece": "straight-h"
                          },
                          {
                            "at": [2, 2],
                            "piece": "straight-h"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-v"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-v"
                          }
                        ]
                      }
                    }
                  ]
                }
              },
              {
                "at": [2, 1],
                "id": "mini-2",
                "puzzle": {
                  "name": "Two Ways",
                  "size": 3,
                  "points": ["left", "right", "top"],
                  "types": {
                    "left": "swap",
                    "right": "swap",
                    "top": "swap"
                  },
                  "blocked": [],
                  "cells": [
                    {
                      "at": [0, 0],
                      "piece": "straight-h",
                      "type": "swap"
                    },
                    {
                      "at": [0, 1],
                      "piece": "straight-h",
                      "type": "swap"
                    },
                    {
                      "at": [0, 2],
                      "piece": "corner-right-bottom",
                      "type": "swap"
                    },
                    {
                      "at": [1, 1],
                      "piece": "straight-h",
                      "type": "swap"
                    },
                    {
                      "at": [1, 2],
                      "piece": "corner-bottom-left",
                      "type": "swap"
                    },
                    {
                      "at": [1, 0],
                      "id": "x1",
                      "puzzle": {
                        "name": "Loop the Loop",
                        "size": 3,
                        "points": ["left", "right", "top", "bottom"],
                        "types": {
                          "left": "swap",
                          "right": "swap",
                          "top": "swap",
                          "bottom": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 0],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [1, 1],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [1, 2],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [2, 2],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [0, 0],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [2, 0],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "corner-right-bottom",
                            "type": "swap"
                          },
                          {
                            "at": [0, 2],
                            "piece": "corner-bottom-left",
                            "type": "swap"
                          }
                        ]
                      }
                    },
                    {
                      "at": [2, 1],
                      "id": "x3",
                      "puzzle": {
                        "name": "Over the Top",
                        "size": 3,
                        "points": ["left", "right"],
                        "types": {
                          "left": "swap",
                          "right": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 0],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [0, 0],
                            "piece": "corner-right-bottom",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [1, 2],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [2, 0],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "corner-bottom-left",
                            "type": "swap"
                          },
                          {
                            "at": [2, 2],
                            "piece": "corner-top-right",
                            "type": "swap"
                          }
                        ]
                      }
                    },
                    {
                      "at": [2, 2],
                      "id": "x2",
                      "puzzle": {
                        "name": "Three Corners",
                        "size": 3,
                        "points": ["left", "top"],
                        "types": {
                          "left": "swap",
                          "top": "swap"
                        },
                        "blocked": [],
                        "cells": [
                          {
                            "at": [1, 0],
                            "piece": "straight-h",
                            "type": "swap"
                          },
                          {
                            "at": [0, 0],
                            "piece": "corner-top-right",
                            "type": "swap"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-v",
                            "type": "swap"
                          },
                          {
                            "at": [2, 0],
                            "piece": "corner-left-top",
                            "type": "swap"
                          },
                          {
                            "at": [2, 1],
                            "piece": "corner-right-bottom",
                            "type": "swap"
                          },
                          {
                            "at": [2, 2],
                            "piece": "corner-left-top",
                            "type": "swap"
                          }
                        ]
                      }
                    }
                  ]
                }
              },
              {
                "at": [1, 2],
                "id": "mini-3",
                "puzzle": {
                  "name": "Upright",
                  "size": 3,
                  "points": ["top", "bottom"],
                  "blocked": [],
                  "cells": [
                    {
                      "at": [1, 1],
                      "piece": "straight-v"
                    },
                    {
                      "at": [0, 0],
                      "id": "g",
                      "puzzle": {
                        "name": "Straight Up",
                        "size": 3,
                        "points": ["top", "bottom"],
                        "blocked": [[1, 0]],
                        "cells": [
                          {
                            "at": [0, 1],
                            "piece": "straight-v"
                          },
                          {
                            "at": [2, 0],
                            "piece": "straight-v"
                          },
                          {
                            "at": [0, 0],
                            "piece": "straight-v"
                          },
                          {
                            "at": [2, 2],
                            "piece": "straight-h"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-h"
                          }
                        ]
                      }
                    },
                    {
                      "at": [2, 2],
                      "id": "h",
                      "puzzle": {
                        "name": "Stand Up",
                        "size": 3,
                        "points": ["top", "right", "bottom", "left"],
                        "blocked": [],
                        "cells": [
                          {
                            "at": [0, 0],
                            "piece": "straight-v"
                          },
                          {
                            "at": [0, 1],
                            "piece": "straight-v"
                          },
                          {
                            "at": [2, 2],
                            "piece": "straight-v"
                          },
                          {
                            "at": [0, 2],
                            "piece": "straight-h"
                          },
                          {
                            "at": [2, 1],
                            "piece": "straight-h"
                          },
                          {
                            "at": [1, 0],
                            "piece": "straight-h"
                          }
                        ]
                      }
                    }
                  ]
                }
              },
              {
                "at": [2, 0],
                "piece": "corner-top-right"
              },
              {
                "at": [1, 1],
                "piece": "straight-h"
              }
            ]
          }
        }
      ]
    }
  };
  C.BUILTIN_LEVELS = {}; // every built-in level by id (the editor can revert to them)
  C.LEVELS.forEach((level) => { C.BUILTIN_LEVELS[level.id] = level; });
  if (C.MY_LEVEL) C.LEVELS.push(Object.assign({}, C.MY_LEVEL, { set: 'mine', title: 'My level', hidden: false }));
})(window.Circuit);
