from bs4 import BeautifulSoup

with open("404_error.html", "r", encoding="utf-8") as f:
    html = f.read()

soup = BeautifulSoup(html, "html.parser")
info = soup.find(id="info")
if info:
    print(info.text)
else:
    print("No info div found")
