# MeiDinoWorld

Ein offline spielbarer Dinopark für Android. Im ersten Abschnitt finden Ranger einen verborgenen Höhleneingang, beobachten Triceratops und richten im Park Wasser, Futter und einen Rückzugsort ein. Nach dem Einzug kommen Besucher und zahlen Eintritt. Bei guter Versorgung kann ein Jungtier schlüpfen. Nach der ersten Expedition kannst du durch den bekannten Eingang in die Triceratops-Höhle zurückkehren. Spuren in der Höhle führen zum Durchgang in den Farnwald. Dort beobachtest du Stegosaurier und baust ihnen ein eigenes Gehege mit Farnbeet, Tränke und Schattenhain. Ein zusätzlicher Besuchersteg verbindet die Anlagen. Auf dem Parkplan wählst du Lage und Maße der Gehege, platzierst Imbiss und Souvenirstand, und gestaltest die Anlage mit Bänken und Bäumen. Parkziele belohnen den weiteren Ausbau. Über „Besuchen“ im Weltenmenü gehst du als Gast durch den Eingang, erkundest die Besucherwege und kaufst mit Spielgeld ein.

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
