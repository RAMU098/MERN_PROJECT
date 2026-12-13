caches
  .open("nest-public-1")
  .then((c) => c.match("/api/public-catalogue"))
  .then((r) => r?.json())
  .then((items) => {
    for (const item of items || []) {
      const p = document.createElement("p");
      p.textContent =
        item.title +
        " · " +
        item.city +
        " · ₹" +
        item.price.toLocaleString("en-IN") +
        (item.listingType === "Rent" ? " per month" : "") +
        " · " +
        item.availability;
      document.querySelector("main").append(p);
    }
  });
