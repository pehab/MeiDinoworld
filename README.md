# MeiDinoWorld

Ein offline spielbarer Dinopark für Android. Als Ranger findest du einen verborgenen Höhleneingang und beobachtest Triceratops in ihrem natürlichen Lebensraum. Derselbe Eingang führt bei weiteren Expeditionen in den Farnwald, die Basaltkammer und die Nebelsenke. Dort kannst du Stegosaurus, Ankylosaurus und Parasaurolophus entdecken. Vom Farnwald zweigt die Spur ins Flusstal ab. Über die Furt gelangst du zu den Iguanodons.

Auf dem Parkplan platzierst du den Eingang, Wege, Gehege, Tieranlagen und Stände. Verbinde die Gehege mit dem Eingang, damit Besucher kommen und Eintritt zahlen. Über „Besuchen“ im Weltenmenü gehst du als Gast durch den Park und kaufst mit Spielgeld ein. Mit den Einnahmen kannst du Futter, Unterhalt, Pfleger und Expeditionsausrüstung bezahlen. Bei guter Versorgung bekommen die Tiere Nachwuchs. Iguanodons wechseln im Park zwischen Uferbecken, Futter und Schatten. Ein mit dem Eingang verbundener Ufer-Aussichtssteg ermöglicht bezahlte Führungen.

Die Parkverwaltung hat Reiter für Bauen, Tiere, Besucher, Erkunden und Kasse. Ein Pfleger betreut bis zu zwei zugewiesene Gehege. Vom frei platzierten Futterlager aus liefert er den Vorrat mit dem Wagen. Ist der Vorrat leer, kauft er einzelne Portionen aus der Parkkasse.

Im Besucher-Reiter siehst du, ob Gäste Sitzplätze oder einen Imbiss am Weg finden. Besucher können am Gehege Stempel für den Besucherpass sammeln. Drei verschiedene Arten ergeben ein Rallye-Abzeichen. Einzelne Welten lassen sich im Weltenmenü nach einer Bestätigung löschen.

Auf Expedition kannst du nach einer Beobachtung mit Fernglas und Kamera näher hinsehen. Parkfotos ergänzen das Feldbuch, lassen sich als Auftrag fürs Parkplakat abgeben und erscheinen im Souvenirstand als Fotokarten. Am verbundenen Aussichtspunkt können Gäste die Fotos ansehen.

Die Gärtnerei versorgt das Futterlager mit eigenen Pflanzen. Die Dino-Familien wechseln sichtbar zwischen Wasser, Futter und Rückzug. Im Tier-Reiter helfen Symbole dabei, die Versorgung zu prüfen.

Hinter der Nebelsenke führt der Hochpfad zu einer wandernden Brachiosaurus-Familie. Im Park kannst du einen Rundgang mit eigenen Gehegestopps an der Rangerstation starten. Besucher können am Bahnhof einsteigen und bis zur selbst platzierten Haltestelle fahren.

Im Bauplan kannst du vergrößern, den Kartenausschnitt verschieben und die Markierung ziehen oder in Halbmeterschritten versetzen. Wege rasten an bestehenden Anschlüssen ein. Ein gebauter Abschnitt dient als Start für den nächsten.

Im Besuchermodus läufst du aus der Ich-Perspektive mit dem Stick oder den Pfeiltasten. Ziehe über die 3D-Ansicht, um dich frei umzusehen.

## Spielen

Veröffentlichte APKs findest du unter [GitHub Releases](https://github.com/pehab/MeiDinoworld/releases). Auf dem Gerät wird Android ab Version 8 mit einem aktuellen Android System WebView und WebGL 2 benötigt. Welten, Parkkasse und Tierpflege werden nur auf dem Gerät gespeichert. Die Schaltfläche „Nach Updates suchen“ fragt die neueste GitHub-Veröffentlichung ab und öffnet einen verfügbaren APK-Download im Browser.

Die Pfeile bewegen den Ranger relativ zur Kamera. Der goldene Marker weist auf das nächste Ziel. Ziehen dreht die Kamera. Am PC sind auch WASD und die Pfeiltasten verfügbar. Vorschub und Einnahmen laufen in der geöffneten Welt.

## Bauen und prüfen

Vorausgesetzt sind JDK 17 oder neuer, Android SDK Platform 35, Build Tools 36.0.0, Bash und zip.

```sh
node tests/world.cjs
bash scripts/build-android.sh debug
```

Der Browser-Code liegt in app/assets und benötigt keine externen Bibliotheken oder Medien. Zum lokalen Start im Browser kann das Verzeichnis von einem lokalen HTTP-Server bereitgestellt werden.

## Veröffentlichung

Der Release-Job setzt einen dauerhaften PKCS12-Signierschlüssel mit Alias meidinoworld voraus. Das Repository-Geheimnis MEIDINOWORLD_SIGNING_JSON enthält keystore als Base64, password und certificateSha256. Der Schlüssel gehört separat gesichert, damit spätere APKs denselben App-Installationsstand aktualisieren können. Der Build prüft den Zertifikatsfingerabdruck und legt Schlüsselmaterial nur temporär ab.

Für neue Versionen werden versionName und versionCode in version.properties erhöht. Die Veröffentlichung kann auf main über einen Commit mit [release] oder durch einen manuellen Workflow-Aufruf mit publish ausgelöst werden. Ein erfolgreicher Android-Offline-Spieltest ist Voraussetzung für den Release-Job.
