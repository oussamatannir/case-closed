# Player's guide

This guide solves one case from start to finish. To follow along, build the browser version ([two commands](HOW-TO.md#play-in-a-browser)), open `demo/index.html` and replay the code `CC-M-000100`. It gives away who did it, so play the case first if you want the surprise.

## 1. Open a case

![The menu, with a case file, a difficulty and a box for a case code](images/menu.jpg)

Pick a case file and a difficulty, then press **Open the case**. Or type a code under **Replay a case code** and press **Replay**.

| Difficulty | Suspects | Actions | Hints |
| --- | --- | --- | --- |
| Easy | 3 | 10 | 2 |
| Medium | 5 | 8 | 3 |
| Hard | 6 | 6 | 3 |

*The Snitch* has no easy version.

## 2. See what happened

![The opening scene: someone walks into the computer lab](images/opening.jpg)

A short scene shows the place, the time and the only thing anybody noticed. Here a print job reached the printer in the 4th-floor computer labs at 13:40. Press **Start investigating** when you are ready.

## 3. Look around

![The campus with its rooms labelled, the crime room in red, and the suspects on the right](images/campus.jpg)

The red label is the crime scene. Suspects and witnesses are on the right. The bar at the bottom shows what you have left: actions, hints, accusations (**Tries**) and points.

## 4. Search rooms and ask people

![Inside the 5th-floor classrooms, with a Search this room button](images/room.jpg)

Click a room, then **Search this room**. Each search costs one action and two points. Pressing **Ask** next to a person costs the same. Not every room or person has something useful to tell you.

![Two new clues in the notebook](images/notebook.jpg)

What you find goes into the **Notebook**. This search found two people who used Moodle in the classrooms at 13:40, the exact time of the crime.

## 5. Check the walk

![The rules: a table of how far each place is from the crime](images/how-to-play.jpg)

This is the whole trick. A sighting clears a suspect when they could not have walked to the crime in time:

| Seen in | Walk to the crime | Cleared when seen |
| --- | --- | --- |
| The crime room | None | Never |
| The same building | 10 minutes | At the exact time of the crime |
| The other building | 20 minutes | Within 10 minutes of the crime |

Jonah and Kofi were in the classrooms at 13:40. That is 10 minutes away from the labs, so neither of them did it. **How to play** in the top bar shows these rules at any time.

## 6. Mark people as you go

![The people list with four suspects marked Cleared and one marked Lead](images/people.jpg)

Press **Mark** to switch between *Cleared*, *Lead* and no mark. Marks are your own notes. The game never tells you whether they are right.

In this case two more searches are enough: 5th-floor office A clears Emi, and the Blackwood entrance clears Maeve.

## 7. Use the evidence board and the timeline

![The evidence board with four suspects stamped Cleared](images/evidence-board.jpg)

The **Evidence board** ties each sighting to its place on the plan. Click a photo to change its mark, or a room on the plan to go there.

![The timeline: four suspects have a place in the red column, Quentin has none](images/timeline.jpg)

The **Timeline** shows the same sightings by time. The red column is the time of the crime. Four suspects were seen somewhere else. Quentin Dray was not.

## 8. Ask for a hint if you are stuck

**Ask the Inspector** gives you one step of the proof, for 15 points.

## 9. Accuse

![A card asks: Accuse Quentin Dray? Two tries left](images/accuse.jpg)

Press **Accuse** next to a name and confirm. You have two tries. A wrong name costs 30 points, and tells you why that person could not have done it. Two wrong names and the case goes cold.

## 10. Read the verdict

![The verdict: Quentin Dray did it, 94 points, Sherlock](images/verdict.jpg)

The left page is the proof. The right page is where everyone really was. You start with 100 points, and what is left sets your rank:

| Points | Rank |
| --- | --- |
| 90 or more | Sherlock |
| 75 to 89 | Detective |
| 60 to 74 | Inspector |
| 40 to 59 | Constable |
| Under 40 | Rookie |

## 11. Keep a record

![The detective record with three finished cases](images/record.jpg)

**Detective record** on the menu lists your finished cases. Only your first result for each case counts, so replaying a solved case does not improve it.

## Good to know

- **Save** keeps one investigation. **Continue saved case** appears on the menu.
- The code in the top bar (`CC-M-000100`) copies when you click it. Send it to a friend to give them the same case.
- **Escape** goes back: from the board to the campus, and from a room to the whole campus.
- **Sound** turns the music and effects on or off.
- On a phone, choose rooms from the **Rooms** tab.

![The game on a phone: menu, rooms, evidence board and verdict](images/phone.jpg)
