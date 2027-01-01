# The Mouth of Stone

Three original, unaccompanied stadium hymns for Turmalin. The same congregation sings as the crowd, the state and a single fighter. Only the spectators get names. Every fighter gets the same first-person pronoun. Even the winning gladiator has misunderstood what the crowd wants.

## I · How Beautiful My Number

**Intro** · Start at match time zero. The first invitations travel down the empty shaft while the players are still behind the gates. The three guests are Uru-Vael, the moon drinker, Ithri of the thousand eyes, and Varrak, who has to bend down to see the fighters.

**Suno style**

```text
Original a cappella arena processional, about 48 seconds, one pass. Voices only. The Herald is an ancient speaking machine with a living throat. Hundreds of identical alien Heralds sing in ranks around a vast vertical Roman amphitheatre. Very low double-voiced basses, wet uvular growls under pure round vowels, hard beak-like consonants snapping shut together, a silvery high choir made of the very same throats. Keep the sung words clear. Enter immediately on a pair of soft, high sung calls. Each guest's name answered from a deeper tier. A huge stately three-beat tread made by mouths alone. On the two team cries the whole shaft answers in unison. Open into exquisite close harmony at “ley sen nu”, as if a prisoner loves the number burned into him. Turmalin fills the vault. Cut off dead together after the final low nu. No soloist, speech, crowd effects, instruments, drums or additional words.
```

**Sung text**

```text
[High choir]
Shai, shai, iruun sha!
Uru Vael, moru lun!
Ithri, aiar esh!
Kolo, Varrak, kolo.

[Two choirs answering]
Siiru es!
Kraa ra dak!
Ghel oru, aresh ara.

[Full choir]
Nu var nai dur.
Dur var sen nu.
Ha, ley sen nu!
Ha, ley sen nu!

Turmalin, Turmalin!
Da kha vun.
Tek nu.
[End]
```

**English**

> Welcome, welcome, starspawn!\
> Uru-Vael, who drank the moon!\
> Ithri of the thousand eyes!\
> Closer, Varrak, closer.
>
> Tide!\
> Ember!\
> Black roses fall, sparks rise.
>
> I give my name to the gate.\
> The gate gives me a number.\
> Oh, how beautiful my number!\
> Oh, how beautiful my number!
>
> Turmalin, Turmalin!\
> One mouth of stone.\
> Take me.

## II · They Meant the Fight

**Victory** · The first vowel comes straight off the lava. The final demand lands on the highest roof.

**Suno style**

```text
Original a cappella triumph, about 26 seconds, one pass. Voices only. Hundreds of identical alien Heralds, ancient speaking machines with living throats, sing around a vertical Roman amphitheatre. Very low double-voiced basses, wet uvular growls under pure round vowels, hard beak-like consonants snapping shut together. Their high register is silver and inhuman. Begin at once on a low rolled “Ara”. A rising peal travels from tier to tier. Each answer climbs higher. The whole choir shouts the name in glorious pitched harmony. The two “Vei” cries are ecstatically sung. Leave a breath. Sing “Nu thal” very tenderly in close harmony. A sudden low unison on “Dur aa”, then the entire vault blazes back in a long, brilliant, merciless final “Vei”. End cleanly. No soloist, speech, crowd effects, instruments, percussion or extra words.
```

**Sung text**

```text
[Low choir rising]
Ara nu, ara nu!
Da kha vun.
Tek nu.

[Full choir]
Ghel en zaa nu.
Aiar kha kor nai nu!
Vei! Vei!

[Soft choir]
Nu thal va siir.
Dur aa.

[All voices]
Vei!
[End]
```

**English**

> Raise me, raise me!\
> One mouth of stone.\
> Take me.
>
> A black rose on my tongue.\
> A thousand mouths cry out my name!\
> Again! Again!
>
> I thought they meant the song.\
> The gate opens.
>
> Again!

## III · Already on Its Feet

**Defeat** · The voices come down from the crown. The last line is sung as gently as a mother telling a child that the fever has broken.

**Suno style**

```text
Original a cappella funeral recessional, about 32 seconds, one pass. Voices only. Hundreds of identical alien Heralds, ancient speaking machines with living throats, sing around a vertical Roman amphitheatre. Very low double-voiced basses, wet uvular growls beneath pure round vowels, hard beak-like consonants snapping shut together. Begin immediately with a high silver chord on “Oru”. A solemn three-beat tread loses one voice on every step down. Tender, gorgeous, utterly pitiless. Lengthen the falling vowels, let the breath drain from the choir. A small knot of basses almost hums the mother's line. “Dur aa” opens an unexpected bright space. Sing the last line gently and in tune, down to the lowest register. A thin overtone hangs over the silence and dies. No soloist, speech, crowd effects, instruments, percussion or extra words.
```

**Sung text**

```text
[High choir descending]
Oru nu, oru nu.
Da kha vun.
Tek nu.

[Low choir]
Aru, luu sen nu.
Uun, ava, uun.

[All voices very softly]
Dur aa.
Sen nu, sen nu.
Sen nu khaar al.
[End]
```

**English**

> Lower me, lower me.\
> One mouth of stone.\
> Take me.
>
> Fire, wash my number clean.\
> Hush, Mother, hush.
>
> The gate opens.\
> My number, my number.\
> My number is already on its feet.

## The sung register of the Herald

The [Herald](../herald/README.md) has sound patterns for events. This ritual dialect gives those sounds words for the first time. The descending hiss of `tide1` becomes **Siiru es**. The rising rasp and cut of `ember1` becomes **Kraa ra dak**. Both calls end with the same chain of sounds, here sung as **da kha vun, tek nu**. The shudder at the start of `layer1` returns in **oru**.

Stretch doubled vowels, roll r, and let kh rasp at the back of the throat. The last consonant closes on the beat. A noun before another noun qualifies it. After a noun, nu means “my”. After a command it means “me”. An action with two objects gives the first to the second. The same word for going up or down becomes a command when it opens a line.

| Words | Meaning |
| --- | --- |
| shai · iruun · sha | welcome · offspring · stars |
| moru · lun · aiar · esh · kolo | drank · moon · a thousand · eye · nearer |
| ghel · aresh · oru · ara | black rose · sparks · descend · ascend |
| nu · var · nai · dur · sen | I, me · give · name · gate · number |
| ha · ley · da · kha · vun · tek | oh · beautiful · stone · mouth · one · take |
| en · zaa · kor · vei | on · tongue · cry aloud · again |
| thal · va · siir · aa | thought · they meant · song · open |
| aru · luu · uun · ava · khaar · al | fire · wash clean · hush · mother · stand · already |

## Installing a set of takes

Use three local vocal renders in the order entrance, victory, defeat. The importer requires Python 3, NumPy, SciPy and FFmpeg with libvorbis and loudnorm. From the repository root run

```sh
python3 tools/import-choir.py intro.wav victory.wav defeat.wav
node tools/bundle.js --public
```

The importer measures the shared resonances of the nine Herald recordings after the relay pulses. It adds that colour to the middle of the stereo mix while leaving the sides intact. This is a subtle timbral match. No announcements are spliced into the choir. A constant gain targets −18 LUFS with a true peak ceiling of −1 dBTP. Each take keeps its own duration.

The game server serves `choir-intro.ogg`, `choir-win.ogg` and `choir-loss.ogg` from `Turmalin/dist/`. The standalone build embeds those same 48 kHz stereo Vorbis files and plays offline. Without a recording, the camera still runs and the game leaves its channel silent.
